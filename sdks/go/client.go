package templr

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"
)

// APIKeyHeader is the header that carries the workspace API key.
const APIKeyHeader = "x-api-key"

// DefaultTimeout is how long the client waits for each request by default.
const DefaultTimeout = 30 * time.Second

// maxResponseBytes caps how much of a response the client reads.
const maxResponseBytes = 32 << 20

// Client is a client of the Templr REST API v1. Every request is scoped to
// the workspace of the API key. A Client is safe for concurrent use.
type Client struct {
	// Templates lists, gets and renders templates.
	Templates *TemplatesService
	// Assets uploads, lists, searches, organizes and deletes images.
	Assets *AssetsService
	// AssetFolders lists the folders of images.
	AssetFolders *AssetFoldersService
	// AuditEvents reads the audit log; it requires a key with the audit grant.
	AuditEvents *AuditEventsService
	// Payments reads the payments of the workspace owner's subscription; it
	// requires a key with the billing grant.
	Payments *PaymentsService

	baseURL    string
	apiKey     string
	httpClient *http.Client
	timeout    time.Duration
}

// Option configures a [Client].
type Option func(*Client)

// WithHTTPClient sets the [*http.Client] that sends requests, e.g. to use a
// proxy or custom TLS settings. By default the client uses [http.DefaultClient].
func WithHTTPClient(httpClient *http.Client) Option {
	return func(c *Client) { c.httpClient = httpClient }
}

// WithTimeout sets how long the client waits for each request
// ([DefaultTimeout] by default). Zero or a negative value disables the
// client timeout; the context of each call still applies.
func WithTimeout(timeout time.Duration) Option {
	return func(c *Client) { c.timeout = timeout }
}

// NewClient creates a client for the Templr instance at baseURL, e.g.
// "https://templr.example.com", authenticated with a workspace API key.
// If Templr is served under a path, include it: "https://example.com/templr".
//
// It returns an error wrapping [ErrInvalidOptions] when apiKey is empty or
// baseURL is not an absolute http(s) URL.
func NewClient(apiKey, baseURL string, options ...Option) (*Client, error) {
	if strings.TrimSpace(apiKey) == "" {
		return nil, fmt.Errorf("%w: the API key must not be empty", ErrInvalidOptions)
	}
	parsed, err := url.Parse(baseURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return nil, fmt.Errorf("%w: the base URL must be an absolute http(s) URL, got %q", ErrInvalidOptions, baseURL)
	}

	c := &Client{baseURL: strings.TrimRight(baseURL, "/"), apiKey: apiKey, httpClient: http.DefaultClient, timeout: DefaultTimeout}
	for _, option := range options {
		option(c)
	}
	if c.httpClient == nil {
		c.httpClient = http.DefaultClient
	}
	c.Templates = &TemplatesService{client: c}
	c.Assets = &AssetsService{client: c}
	c.AssetFolders = &AssetFoldersService{client: c}
	c.AuditEvents = &AuditEventsService{client: c}
	c.Payments = &PaymentsService{client: c}
	return c, nil
}

// GetOpenAPIDocument gets the OpenAPI 3.1 document of the API served by this instance.
func (c *Client) GetOpenAPIDocument(ctx context.Context) (OpenAPIDocument, error) {
	var document OpenAPIDocument
	if err := c.send(ctx, request{method: http.MethodGet, path: "/api/v1/openapi.json"}, &document); err != nil {
		return nil, err
	}
	return document, nil
}

// request is one call to the API.
type request struct {
	method string
	// path starts with /api/v1.
	path  string
	query url.Values
	// body is sent as JSON when not nil.
	body any
}

// send sends a request and decodes its JSON body into out, then validates it.
func (c *Client) send(ctx context.Context, r request, out validator) error {
	callCtx := ctx
	if c.timeout > 0 {
		var cancel context.CancelFunc
		callCtx, cancel = context.WithTimeout(ctx, c.timeout)
		defer cancel()
	}

	target := c.baseURL + r.path
	if len(r.query) > 0 {
		target += "?" + r.query.Encode()
	}

	var body io.Reader
	if r.body != nil {
		encoded, err := json.Marshal(r.body)
		if err != nil {
			return fmt.Errorf("templr: encoding the request body: %w", err)
		}
		body = bytes.NewReader(encoded)
	}

	req, err := http.NewRequestWithContext(callCtx, r.method, target, body)
	if err != nil {
		return fmt.Errorf("templr: building the request: %w", err)
	}
	req.Header.Set(APIKeyHeader, c.apiKey)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "templr-go/"+Version)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}

	res, err := c.httpClient.Do(req)
	if err != nil {
		return c.transportError(ctx, err)
	}
	defer res.Body.Close()

	raw, err := io.ReadAll(io.LimitReader(res.Body, maxResponseBytes))
	if err != nil {
		return c.transportError(ctx, err)
	}

	if res.StatusCode < 200 || res.StatusCode > 299 {
		return errorFromResponse(res, raw)
	}

	if err := json.Unmarshal(raw, out); err != nil {
		return &UnexpectedResponseError{Code: CodeUnexpectedResponse, StatusCode: res.StatusCode, Body: string(raw), Err: err}
	}
	if err := out.validate(); err != nil {
		return &UnexpectedResponseError{Code: CodeUnexpectedResponse, StatusCode: res.StatusCode, Body: string(raw), Err: err}
	}
	return nil
}

// upload sends a file to a presigned storage form: the fields, then the file
// as the last field. The form is for the bucket, not the API, so it never
// carries the API key.
func (c *Client) upload(ctx context.Context, presigned PresignedUpload, content []byte, contentType ImageContentType) error {
	callCtx := ctx
	if c.timeout > 0 {
		var cancel context.CancelFunc
		callCtx, cancel = context.WithTimeout(ctx, c.timeout)
		defer cancel()
	}

	var form bytes.Buffer
	writer := multipart.NewWriter(&form)
	// Sorted so the form is the same on every call; the bucket only needs the file last.
	names := make([]string, 0, len(presigned.Fields))
	for name := range presigned.Fields {
		names = append(names, name)
	}
	sort.Strings(names)
	for _, name := range names {
		if err := writer.WriteField(name, presigned.Fields[name]); err != nil {
			return fmt.Errorf("templr: encoding the upload form: %w", err)
		}
	}
	header := textproto.MIMEHeader{}
	header.Set("Content-Disposition", `form-data; name="file"; filename="file"`)
	header.Set("Content-Type", string(contentType))
	part, err := writer.CreatePart(header)
	if err == nil {
		_, err = part.Write(content)
	}
	if err == nil {
		err = writer.Close()
	}
	if err != nil {
		return fmt.Errorf("templr: encoding the upload form: %w", err)
	}

	req, err := http.NewRequestWithContext(callCtx, http.MethodPost, presigned.URL, &form)
	if err != nil {
		return fmt.Errorf("templr: building the upload request: %w", err)
	}
	req.Header.Set("Content-Type", writer.FormDataContentType())
	req.Header.Set("User-Agent", "templr-go/"+Version)

	res, err := c.httpClient.Do(req)
	if err != nil {
		return c.transportError(ctx, err)
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, maxResponseBytes))
	if err != nil {
		return c.transportError(ctx, err)
	}
	if res.StatusCode < 200 || res.StatusCode > 299 {
		return &UploadError{Code: CodeUploadFailed, StatusCode: res.StatusCode, Body: string(raw)}
	}
	return nil
}

// transportError wraps a failure to get a response. When the caller's own
// context was canceled or expired, its error is returned as is.
func (c *Client) transportError(ctx context.Context, err error) error {
	if ctxErr := ctx.Err(); ctxErr != nil {
		return ctxErr
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return &ConnectionError{Code: CodeTimeout, Err: err}
	}
	return &ConnectionError{Code: CodeConnectionError, Err: err}
}

// errorBody is the body of every error response.
type errorBody struct {
	Error *struct {
		Code    string   `json:"code"`
		Message string   `json:"message"`
		Issues  []string `json:"issues"`
	} `json:"error"`
}

func errorFromResponse(res *http.Response, raw []byte) *APIError {
	apiErr := &APIError{
		StatusCode: res.StatusCode,
		Code:       CodeUnknownError,
		Message:    fmt.Sprintf("HTTP %d response without a Templr error body.", res.StatusCode),
		Issues:     []string{},
	}
	var body errorBody
	if json.Unmarshal(raw, &body) == nil && body.Error != nil && body.Error.Code != "" {
		apiErr.Code = body.Error.Code
		apiErr.Message = body.Error.Message
		if body.Error.Issues != nil {
			apiErr.Issues = body.Error.Issues
		}
	}
	if res.StatusCode == http.StatusTooManyRequests {
		if seconds, err := strconv.Atoi(res.Header.Get("Retry-After")); err == nil && seconds >= 0 {
			apiErr.RetryAfter = time.Duration(seconds) * time.Second
		}
	}
	return apiErr
}

// pathID formats an id for a URL path, escaping anything that is not a plain path segment.
func pathID(id string) string {
	return url.PathEscape(id)
}

// listQuery is the query of the list operations. Only the template lists
// send the order.
func listQuery(params *ListParams, draft bool, sortable bool) url.Values {
	return listQueryOf(params, draft, sortable, false)
}

// listQueryOf builds the query of a list; assets adds the Folder and Search
// filters of the asset list.
func listQueryOf(params *ListParams, draft bool, sortable bool, assets bool) url.Values {
	query := url.Values{}
	if params != nil {
		if assets && params.Folder != "" {
			query.Set("folder", params.Folder)
		}
		if assets && params.Search != "" {
			query.Set("search", params.Search)
		}
		if params.Cursor != "" {
			query.Set("cursor", params.Cursor)
		}
		if params.Limit > 0 {
			query.Set("limit", strconv.Itoa(params.Limit))
		}
		if sortable && params.Order != "" {
			query.Set("order", string(params.Order))
		}
	}
	if draft {
		query.Set("draft", "true")
	}
	return query
}

// SortOrder is the order of the template lists.
type SortOrder string

const (
	// SortDesc lists the newest first; it is the API default.
	SortDesc SortOrder = "desc"
	// SortAsc lists the oldest first.
	SortAsc SortOrder = "asc"
)

// ListParams are the options of the list operations.
type ListParams struct {
	// Cursor is the NextCursor of the previous page; empty for the first page.
	Cursor string
	// Limit is the number of items per page, from 1 to 100; zero uses the API default (20).
	Limit int
	// Order is the order of the template lists ([SortDesc] or [SortAsc]); empty uses
	// the API default ([SortDesc]). Keep the same order when passing Cursor. The
	// asset list ignores it.
	Order SortOrder
	// Folder lists only the images of a folder: its id, or "root" for the
	// images outside every folder. Empty lists every image. Only the asset
	// list uses it.
	Folder string
	// Search lists only the images whose file name or description contains
	// this text, whatever its case (at most 100 characters). Only the asset
	// list uses it.
	Search string
}

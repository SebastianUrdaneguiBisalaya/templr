package templr

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
)

// Sentinel errors for matching an [*APIError] by HTTP status with [errors.Is]:
//
//	if errors.Is(err, templr.ErrNotFound) { ... }
var (
	// ErrBadRequest matches 400: the request is invalid (invalid_input, validation_error).
	ErrBadRequest = errors.New("templr: bad request")
	// ErrUnauthorized matches 401: the API key is missing, unknown or expired (unauthorized).
	ErrUnauthorized = errors.New("templr: unauthorized")
	// ErrForbidden matches 403: the API key scope does not allow this operation (forbidden).
	ErrForbidden = errors.New("templr: forbidden")
	// ErrNotFound matches 404: the resource does not exist or belongs to another workspace (not_found).
	ErrNotFound = errors.New("templr: not found")
	// ErrConflict matches 409: the resource is not in the expected state, e.g. the file is not uploaded yet
	// (upload_missing), or another variable already has the new key (conflict).
	ErrConflict = errors.New("templr: conflict")
	// ErrPayloadTooLarge matches 413: the request body is too large (payload_too_large).
	ErrPayloadTooLarge = errors.New("templr: payload too large")
	// ErrUnprocessable matches 422: the template document does not match the
	// document model (invalid_document); [APIError.Issues] lists every problem.
	ErrUnprocessable = errors.New("templr: unprocessable")
	// ErrRateLimited matches 429: the API key is over its rate limit (rate_limited).
	ErrRateLimited = errors.New("templr: rate limited")
	// ErrServer matches any 5xx status: the server or its storage failed
	// (internal_error, database_error, render_failed, storage_error, storage_not_configured).
	ErrServer = errors.New("templr: server error")
)

// ErrInvalidOptions is returned by [NewClient] when the API key is empty or
// the base URL is not an absolute http(s) URL.
var ErrInvalidOptions = errors.New("templr: invalid options")

// Error codes of the errors created by the SDK itself; errors returned by the
// API carry the code sent by the API instead.
const (
	// CodeConnectionError is the code of a [*ConnectionError] for a failed connection.
	CodeConnectionError = "connection_error"
	// CodeTimeout is the code of a [*ConnectionError] for a request that took longer than the client timeout.
	CodeTimeout = "timeout"
	// CodeUnexpectedResponse is the code of an [*UnexpectedResponseError].
	CodeUnexpectedResponse = "unexpected_response"
	// CodeUploadFailed is the code of an [*UploadError].
	CodeUploadFailed = "upload_failed"
	// CodeUnknownError is the code of an [*APIError] whose response has no Templr error body,
	// for example an HTML page from a proxy.
	CodeUnknownError = "unknown_error"
)

// APIError is an error status returned by the API.
type APIError struct {
	// StatusCode is the HTTP status of the response.
	StatusCode int
	// Code is the machine-readable error code sent by the API, e.g. "not_found"
	// or "validation_error"; [CodeUnknownError] when the response has no Templr error body.
	Code string
	// Message is the human-readable error message sent by the API.
	Message string
	// Issues lists every validation problem found; empty for other errors.
	Issues []string
	// RetryAfter is how long to wait before retrying, from the Retry-After
	// header of a 429 response; zero when not sent.
	RetryAfter time.Duration
}

func (e *APIError) Error() string {
	return fmt.Sprintf("templr: %d %s: %s", e.StatusCode, e.Code, e.Message)
}

// Is reports whether target is the sentinel error of the status of e, so
// errors.Is(err, ErrNotFound) matches a 404 [*APIError].
func (e *APIError) Is(target error) bool {
	switch e.StatusCode {
	case http.StatusBadRequest:
		return target == ErrBadRequest
	case http.StatusUnauthorized:
		return target == ErrUnauthorized
	case http.StatusForbidden:
		return target == ErrForbidden
	case http.StatusNotFound:
		return target == ErrNotFound
	case http.StatusConflict:
		return target == ErrConflict
	case http.StatusRequestEntityTooLarge:
		return target == ErrPayloadTooLarge
	case http.StatusUnprocessableEntity:
		return target == ErrUnprocessable
	case http.StatusTooManyRequests:
		return target == ErrRateLimited
	default:
		return e.StatusCode >= 500 && target == ErrServer
	}
}

// ConnectionError reports that a request did not get a response: the server
// could not be reached, or the request took longer than the client timeout.
type ConnectionError struct {
	// Code is [CodeTimeout] when the client timeout expired, [CodeConnectionError] otherwise.
	Code string
	// Err is the underlying error.
	Err error
}

func (e *ConnectionError) Error() string {
	if e.Code == CodeTimeout {
		return "templr: the request to the Templr API timed out: " + e.Err.Error()
	}
	return "templr: could not connect to the Templr API: " + e.Err.Error()
}

func (e *ConnectionError) Unwrap() error { return e.Err }

// Timeout reports whether the client timeout expired.
func (e *ConnectionError) Timeout() bool { return e.Code == CodeTimeout }

// UnexpectedResponseError reports that the API answered with a success status
// but a body the client does not understand. This usually means the server
// runs an incompatible version of the API.
type UnexpectedResponseError struct {
	// Code is always [CodeUnexpectedResponse].
	Code string
	// StatusCode is the HTTP status of the response.
	StatusCode int
	// Body is the raw response body.
	Body string
	// Err describes what does not match.
	Err error
}

func (e *UnexpectedResponseError) Error() string {
	return "templr: the API response does not match the expected shape: " + e.Err.Error()
}

func (e *UnexpectedResponseError) Unwrap() error { return e.Err }

// UploadError reports that the storage bucket rejected the file of an image
// upload: a file of another type or size than the upload was started with, or
// an expired upload.
type UploadError struct {
	// Code is always [CodeUploadFailed].
	Code string
	// StatusCode is the HTTP status of the bucket response.
	StatusCode int
	// Body is the raw response body.
	Body string
}

func (e *UploadError) Error() string {
	return fmt.Sprintf("templr: the storage bucket rejected the file with HTTP %d", e.StatusCode)
}

// missingFields reports the required fields of a response that are empty.
type missingFields []string

func (m *missingFields) check(name string, empty bool) {
	if empty {
		*m = append(*m, name)
	}
}

func (m missingFields) err() error {
	if len(m) == 0 {
		return nil
	}
	return fmt.Errorf("missing required fields: %s", strings.Join(m, ", "))
}

package templr

import (
	"encoding/json"
	"errors"
	"fmt"
	"time"
)

// ImageContentType is an image type the API accepts for uploads.
type ImageContentType string

// The image types the API accepts for uploads.
const (
	ImageGIF  ImageContentType = "image/gif"
	ImageJPEG ImageContentType = "image/jpeg"
	ImagePNG  ImageContentType = "image/png"
	ImageWebP ImageContentType = "image/webp"
)

// Page is a page of a list.
type Page[T any] struct {
	// Items are the items of this page.
	Items []T `json:"items"`
	// NextCursor is the cursor of the next page; empty on the last page.
	NextCursor string `json:"nextCursor"`
	// Total is how many items the whole list has.
	Total int `json:"total"`
}

// TemplateMark is a mark applied to text in a template document, e.g. bold or a link.
type TemplateMark struct {
	Type  string         `json:"type"`
	Attrs map[string]any `json:"attrs,omitempty"`
}

// TemplateNode is a node of a template document, e.g. a paragraph, an image or a text run.
type TemplateNode struct {
	Type    string         `json:"type"`
	Attrs   map[string]any `json:"attrs,omitempty"`
	Content []TemplateNode `json:"content,omitempty"`
	Marks   []TemplateMark `json:"marks,omitempty"`
	Text    string         `json:"text,omitempty"`
}

// TemplateDocument is the editable document of a template.
type TemplateDocument struct {
	// Type is always "doc".
	Type    string         `json:"type"`
	Content []TemplateNode `json:"content"`
}

// TemplateSummary is a template without its document (the draft editors work on).
type TemplateSummary struct {
	ID          string    `json:"id"`
	WorkspaceID string    `json:"workspaceId"`
	Name        string    `json:"name"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

// Template is a template with its draft document.
type Template struct {
	TemplateSummary
	Document TemplateDocument `json:"document"`
	// BrandKitID is the brand kit the template renders with; nil for the
	// workspace default (or when the instance does not return it).
	BrandKitID *string `json:"brandKitId"`
}

// SavedTemplate is a template created or updated through the API, with the
// link that opens it in the editor.
type SavedTemplate struct {
	Template
	// EditorURL is the page of the app that opens the template in the editor,
	// which shows the templates of the user's active workspace.
	EditorURL string `json:"editorUrl"`
}

// TemplateVersionSummary is a published version of a template, without its document.
type TemplateVersionSummary struct {
	ID          string    `json:"id"`
	TemplateID  string    `json:"templateId"`
	WorkspaceID string    `json:"workspaceId"`
	Name        string    `json:"name"`
	Version     int       `json:"version"`
	PublishedAt time.Time `json:"publishedAt"`
}

// TemplateVersion is a published version of a template, with its document.
type TemplateVersion struct {
	TemplateVersionSummary
	Document TemplateDocument `json:"document"`
}

// RenderedTemplate is a rendered email.
type RenderedTemplate struct {
	// HTML is the email HTML.
	HTML string `json:"html"`
	// Text is the plain text version of the email.
	Text string `json:"text"`
}

// TemplateVariable is a variable of a template.
type TemplateVariable struct {
	// Key is the key its value is sent with when rendering.
	Key string `json:"key"`
	// Fallback is what renders without a value; nil for nothing.
	Fallback *string `json:"fallback"`
}

// Asset is an uploaded image with its public URL.
type Asset struct {
	ID          string `json:"id"`
	WorkspaceID string `json:"workspaceId"`
	ContentType string `json:"contentType"`
	// Name is the uploaded file's name; nil when the image was uploaded
	// without one or the instance does not return it.
	Name      *string `json:"name"`
	SizeBytes int64   `json:"sizeBytes"`
	URL       string  `json:"url"`
	// PreviewURL is a small WebP preview, at most 256 pixels on its longest
	// side; the image URL for images uploaded before previews existed, or
	// when the instance does not return previews.
	PreviewURL string `json:"previewUrl"`
	// FolderID is the folder the image is in; nil at the root.
	FolderID *string `json:"folderId"`
	// Description is what the image shows, used as its alt text; nil until
	// someone describes it.
	Description *string `json:"description"`
	// Width and Height are the size in pixels, read from the image by the
	// server; nil when they are not known.
	Width     *int      `json:"width"`
	Height    *int      `json:"height"`
	CreatedAt time.Time `json:"createdAt"`
}

// UnmarshalJSON decodes an asset; instances older than previews return no
// previewUrl, so the image itself is its preview.
func (a *Asset) UnmarshalJSON(data []byte) error {
	type plain Asset
	if err := json.Unmarshal(data, (*plain)(a)); err != nil {
		return err
	}
	if a.PreviewURL == "" {
		a.PreviewURL = a.URL
	}
	return nil
}

// AssetFolder is a folder of images.
type AssetFolder struct {
	ID          string `json:"id"`
	WorkspaceID string `json:"workspaceId"`
	// Name is unique in the workspace, whatever its case.
	Name string `json:"name"`
	// AssetCount is how many uploaded images it holds.
	AssetCount int       `json:"assetCount"`
	CreatedAt  time.Time `json:"createdAt"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

// AuditActor is who did an audited action: a member (Type "user", by user
// id) or an API key (Type "api_key", by key id).
type AuditActor struct {
	ID   string `json:"id"`
	Type string `json:"type"`
}

// AuditEvent is a recorded event of the workspace audit log.
type AuditEvent struct {
	ID string `json:"id"`
	// Action is what happened, e.g. "template.published".
	Action string     `json:"action"`
	Actor  AuditActor `json:"actor"`
	// ResourceType is what it happened to, e.g. "template".
	ResourceType string `json:"resourceType"`
	ResourceID   string `json:"resourceId"`
	// ResourceExists tells whether the template or component still exists;
	// always false for other resources.
	ResourceExists bool `json:"resourceExists"`
	// Metadata holds the non-secret details, which depend on the action:
	// strings, numbers (float64), booleans or nil.
	Metadata  map[string]any `json:"metadata"`
	CreatedAt time.Time      `json:"createdAt"`
}

// Payment is a payment of the workspace owner's subscription. It never holds
// card numbers or tokens.
type Payment struct {
	ID string `json:"id"`
	// Status is the status as Mercado Pago reports it, e.g. "approved",
	// "rejected" or "refunded".
	Status string `json:"status"`
	// Amount is the charged amount, in Currency.
	Amount float64 `json:"amount"`
	// AmountRefunded is how much of the amount was refunded; zero when nothing was.
	AmountRefunded float64 `json:"amountRefunded"`
	// Currency is the ISO 4217 code of the currency, e.g. "USD".
	Currency string `json:"currency"`
	// PaymentMethodID is the card brand, e.g. "visa"; nil when unknown.
	PaymentMethodID *string `json:"paymentMethodId"`
	// CardLastFourDigits are the last four digits of the card; nil when unknown.
	CardLastFourDigits *string `json:"cardLastFourDigits"`
	// PaidAt is when the payment was approved; nil while it is not.
	PaidAt    *time.Time `json:"paidAt"`
	CreatedAt time.Time  `json:"createdAt"`
	// ReceiptURL is the page of the app that opens the receipt, where the
	// workspace owner can print it as PDF; nil when the payment has no
	// receipt (only approved payments get one).
	ReceiptURL *string `json:"receiptUrl"`
}

// PresignedUpload tells where and how to upload the file of a pending image
// upload: send every entry of Fields, then the file as the last field, as
// multipart/form-data to URL.
type PresignedUpload struct {
	URL    string            `json:"url"`
	Fields map[string]string `json:"fields"`
}

// AssetUpload is a pending image upload.
type AssetUpload struct {
	// AssetID is the id of the image; confirm the upload with it.
	AssetID string `json:"assetId"`
	// ExpiresAt is the moment before which the file must be uploaded.
	ExpiresAt time.Time `json:"expiresAt"`
	// Upload tells where and how to upload the file.
	Upload PresignedUpload `json:"upload"`
	// URL is the public URL the image will have once confirmed.
	URL string `json:"url"`
}

// Deleted is the id of a deleted resource.
type Deleted struct {
	ID string `json:"id"`
}

// OpenAPIDocument is the OpenAPI 3.1 document served by an instance.
type OpenAPIDocument map[string]any

// validator is implemented by every response type: it reports required
// fields the API did not send, since encoding/json leaves them empty.
type validator interface {
	validate() error
}

func (d *TemplateDocument) validate() error {
	if d.Type != "doc" {
		return fmt.Errorf("document type %q is not \"doc\"", d.Type)
	}
	return validateNodes(d.Content)
}

func validateNodes(nodes []TemplateNode) error {
	for i := range nodes {
		if nodes[i].Type == "" {
			return errors.New("a document node has no type")
		}
		for _, mark := range nodes[i].Marks {
			if mark.Type == "" {
				return errors.New("a document mark has no type")
			}
		}
		if err := validateNodes(nodes[i].Content); err != nil {
			return err
		}
	}
	return nil
}

func (t *TemplateSummary) validate() error {
	var m missingFields
	m.check("id", t.ID == "")
	m.check("workspaceId", t.WorkspaceID == "")
	m.check("createdAt", t.CreatedAt.IsZero())
	m.check("updatedAt", t.UpdatedAt.IsZero())
	return m.err()
}

func (t *Template) validate() error {
	return errors.Join(t.TemplateSummary.validate(), t.Document.validate())
}

func (t *SavedTemplate) validate() error {
	var m missingFields
	m.check("editorUrl", t.EditorURL == "")
	return errors.Join(t.Template.validate(), m.err())
}

func (v *TemplateVersionSummary) validate() error {
	var m missingFields
	m.check("id", v.ID == "")
	m.check("templateId", v.TemplateID == "")
	m.check("workspaceId", v.WorkspaceID == "")
	m.check("version", v.Version < 1)
	m.check("publishedAt", v.PublishedAt.IsZero())
	return m.err()
}

func (v *TemplateVersion) validate() error {
	return errors.Join(v.TemplateVersionSummary.validate(), v.Document.validate())
}

func (r *RenderedTemplate) validate() error {
	var m missingFields
	m.check("html", r.HTML == "")
	return m.err()
}

func (v *TemplateVariable) validate() error {
	var m missingFields
	m.check("key", v.Key == "")
	return m.err()
}

func (a *Asset) validate() error {
	var m missingFields
	m.check("id", a.ID == "")
	m.check("workspaceId", a.WorkspaceID == "")
	m.check("contentType", a.ContentType == "")
	m.check("url", a.URL == "")
	m.check("createdAt", a.CreatedAt.IsZero())
	return m.err()
}

func (f *AssetFolder) validate() error {
	var m missingFields
	m.check("id", f.ID == "")
	m.check("workspaceId", f.WorkspaceID == "")
	m.check("name", f.Name == "")
	m.check("createdAt", f.CreatedAt.IsZero())
	m.check("updatedAt", f.UpdatedAt.IsZero())
	return m.err()
}

func (e *AuditEvent) validate() error {
	var m missingFields
	m.check("id", e.ID == "")
	m.check("action", e.Action == "")
	m.check("actor.id", e.Actor.ID == "")
	m.check("actor.type", e.Actor.Type == "")
	m.check("resourceType", e.ResourceType == "")
	m.check("resourceId", e.ResourceID == "")
	m.check("createdAt", e.CreatedAt.IsZero())
	return m.err()
}

func (p *Payment) validate() error {
	var m missingFields
	m.check("id", p.ID == "")
	m.check("status", p.Status == "")
	m.check("currency", p.Currency == "")
	m.check("createdAt", p.CreatedAt.IsZero())
	return m.err()
}

func (u *AssetUpload) validate() error {
	var m missingFields
	m.check("assetId", u.AssetID == "")
	m.check("expiresAt", u.ExpiresAt.IsZero())
	m.check("upload.url", u.Upload.URL == "")
	m.check("url", u.URL == "")
	return m.err()
}

func (d *Deleted) validate() error {
	var m missingFields
	m.check("id", d.ID == "")
	return m.err()
}

func (d *OpenAPIDocument) validate() error {
	if len(*d) == 0 {
		return errors.New("the document is empty")
	}
	return nil
}

func validatePage[T any](p *Page[T], item func(*T) error) error {
	for i := range p.Items {
		if err := item(&p.Items[i]); err != nil {
			return fmt.Errorf("items[%d]: %w", i, err)
		}
	}
	return nil
}

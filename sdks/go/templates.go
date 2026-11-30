package templr

import (
	"context"
	"net/http"
	"net/url"
)

// TemplatesService lists, gets and renders the templates of the workspace.
// It requires a read or write API key.
//
// By default the API serves the latest published version of each template;
// the *Draft methods and [RenderParams.Draft] serve the draft editors work on.
type TemplatesService struct {
	client *Client
}

// RenderParams are the options of [TemplatesService.Render].
type RenderParams struct {
	// Values for the placeholders, by key; missing keys use the placeholder's fallback.
	Values map[string]string
	// Draft renders the draft instead of the latest published version.
	Draft bool
}

type templateVersionPage struct{ Page[TemplateVersionSummary] }

func (p *templateVersionPage) validate() error {
	return validatePage(&p.Page, (*TemplateVersionSummary).validate)
}

type templateSummaryPage struct{ Page[TemplateSummary] }

func (p *templateSummaryPage) validate() error {
	return validatePage(&p.Page, (*TemplateSummary).validate)
}

// List lists the published templates, each with its latest version, most
// recently published first. params may be nil.
func (s *TemplatesService) List(ctx context.Context, params *ListParams) (*Page[TemplateVersionSummary], error) {
	var page templateVersionPage
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/templates", query: listQuery(params, false)}, &page); err != nil {
		return nil, err
	}
	return &page.Page, nil
}

// ListDrafts lists every template with its draft, most recently updated
// first. params may be nil.
func (s *TemplatesService) ListDrafts(ctx context.Context, params *ListParams) (*Page[TemplateSummary], error) {
	var page templateSummaryPage
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/templates", query: listQuery(params, true)}, &page); err != nil {
		return nil, err
	}
	return &page.Page, nil
}

// Get gets the latest published version of a template, with its document.
// It returns an error matching [ErrNotFound] when the template does not
// exist or was never published.
func (s *TemplatesService) Get(ctx context.Context, templateID string) (*TemplateVersion, error) {
	var version TemplateVersion
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/templates/" + pathID(templateID)}, &version); err != nil {
		return nil, err
	}
	return &version, nil
}

// GetDraft gets the draft of a template, with its document. It returns an
// error matching [ErrNotFound] when the template does not exist.
func (s *TemplatesService) GetDraft(ctx context.Context, templateID string) (*Template, error) {
	var template Template
	query := url.Values{"draft": {"true"}}
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/templates/" + pathID(templateID), query: query}, &template); err != nil {
		return nil, err
	}
	return &template, nil
}

// Render renders a template to email HTML and plain text. params may be nil.
// It returns an error matching [ErrNotFound] when the template does not
// exist, or was never published and params.Draft is false.
func (s *TemplatesService) Render(ctx context.Context, templateID string, params *RenderParams) (*RenderedTemplate, error) {
	body := map[string]map[string]string{}
	query := url.Values{}
	if params != nil {
		if params.Values != nil {
			body["values"] = params.Values
		}
		if params.Draft {
			query.Set("draft", "true")
		}
	}
	var rendered RenderedTemplate
	r := request{method: http.MethodPost, path: "/api/v1/templates/" + pathID(templateID) + "/render", query: query, body: body}
	if err := s.client.send(ctx, r, &rendered); err != nil {
		return nil, err
	}
	return &rendered, nil
}

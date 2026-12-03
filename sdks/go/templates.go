package templr

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
)

// TemplatesService lists, gets and renders the templates of the workspace,
// and manages their variables. It requires a read or write API key.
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

// ListVariablesParams are the options of [TemplatesService.ListVariables].
type ListVariablesParams struct {
	// Draft lists the variables of the draft instead of the latest published version.
	Draft bool
}

// UpdateVariableParams is a change to a variable of the draft: a new key, a
// new fallback or both.
type UpdateVariableParams struct {
	// Key is the new key: letters, digits and _, starting with a letter or _.
	// Empty keeps the current key.
	Key string
	// Fallback is the new fallback, what renders without a value. Nil keeps
	// the current one.
	Fallback *string
	// ClearFallback removes the fallback, so nothing renders without a value.
	// It takes precedence over Fallback.
	ClearFallback bool
}

type templateVariableList struct {
	Items []TemplateVariable `json:"items"`
}

func (l *templateVariableList) validate() error {
	for i := range l.Items {
		if err := l.Items[i].validate(); err != nil {
			return fmt.Errorf("items[%d]: %w", i, err)
		}
	}
	return nil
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
// recently published first, or oldest first with params.Order [SortAsc].
// params may be nil.
func (s *TemplatesService) List(ctx context.Context, params *ListParams) (*Page[TemplateVersionSummary], error) {
	var page templateVersionPage
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/templates", query: listQuery(params, false, true)}, &page); err != nil {
		return nil, err
	}
	return &page.Page, nil
}

// ListDrafts lists every template with its draft, most recently updated
// first, or oldest first with params.Order [SortAsc]. params may be nil.
func (s *TemplatesService) ListDrafts(ctx context.Context, params *ListParams) (*Page[TemplateSummary], error) {
	var page templateSummaryPage
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/templates", query: listQuery(params, true, true)}, &page); err != nil {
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

// ListVariables lists the variables of a template: the values
// [TemplatesService.Render] takes. Each key appears once, in document order;
// the list is not paginated. params may be nil. It returns an error matching
// [ErrNotFound] when the template does not exist, or was never published and
// params.Draft is false.
func (s *TemplatesService) ListVariables(ctx context.Context, templateID string, params *ListVariablesParams) ([]TemplateVariable, error) {
	query := url.Values{}
	if params != nil && params.Draft {
		query.Set("draft", "true")
	}
	var list templateVariableList
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/templates/" + pathID(templateID) + "/variables", query: query}, &list); err != nil {
		return nil, err
	}
	return list.Items, nil
}

// UpdateVariable renames a variable of the draft, changes its fallback or
// both, at every occurrence, and returns the variable as it is now. Published
// versions are not changed. It requires a write API key.
//
// It returns an error matching [ErrBadRequest] when params changes nothing or
// the new key is invalid, [ErrNotFound] when the template or the variable does
// not exist, and [ErrConflict] when another variable already has the new key.
func (s *TemplatesService) UpdateVariable(ctx context.Context, templateID, key string, params UpdateVariableParams) (*TemplateVariable, error) {
	body := map[string]*string{}
	if params.Key != "" {
		body["key"] = &params.Key
	}
	if params.ClearFallback {
		body["fallback"] = nil
	} else if params.Fallback != nil {
		body["fallback"] = params.Fallback
	}
	var variable TemplateVariable
	r := request{method: http.MethodPatch, path: "/api/v1/templates/" + pathID(templateID) + "/variables/" + pathID(key), body: body}
	if err := s.client.send(ctx, r, &variable); err != nil {
		return nil, err
	}
	return &variable, nil
}

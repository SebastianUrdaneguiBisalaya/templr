package templr_test

// Checks the SDK against the OpenAPI document of the REST API v1.
//
// For every operation of the document, the SDK must send the documented
// method, path, query parameters and body, and must accept the documented
// response. testdata/openapi.json is a copy of the document; refresh it
// with `make sdk-go-spec`.

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"github.com/santhosh-tekuri/jsonschema/v6"

	templr "github.com/SebastianUrdaneguiBisalaya/templr/sdks/go"
)

const specURL = "https://templr.test/openapi.json"

type documentedOperation struct {
	method      string
	path        string
	queryParams map[string]bool
	hasBody     bool
	responses   map[string]bool
}

// spec is the parsed OpenAPI document and a compiler that resolves pointers into it.
type spec struct {
	operations map[string]documentedOperation
	compiler   *jsonschema.Compiler
	cache      map[string]*jsonschema.Schema
	apiKeyName string
}

func loadSpec(t *testing.T) *spec {
	t.Helper()
	raw, err := os.ReadFile("testdata/openapi.json")
	if err != nil {
		t.Fatal(err)
	}

	var document struct {
		Paths map[string]map[string]struct {
			OperationID string `json:"operationId"`
			Parameters  []struct {
				In   string `json:"in"`
				Name string `json:"name"`
			} `json:"parameters"`
			RequestBody json.RawMessage            `json:"requestBody"`
			Responses   map[string]json.RawMessage `json:"responses"`
		} `json:"paths"`
		Components struct {
			SecuritySchemes struct {
				APIKeyHeader struct {
					Name string `json:"name"`
				} `json:"ApiKeyHeader"`
			} `json:"securitySchemes"`
		} `json:"components"`
	}
	if err := json.Unmarshal(raw, &document); err != nil {
		t.Fatal(err)
	}

	s := &spec{operations: map[string]documentedOperation{}, cache: map[string]*jsonschema.Schema{}, apiKeyName: document.Components.SecuritySchemes.APIKeyHeader.Name}
	for path, item := range document.Paths {
		for method, operation := range item {
			documented := documentedOperation{method: method, path: path, queryParams: map[string]bool{}, hasBody: operation.RequestBody != nil, responses: map[string]bool{}}
			for _, parameter := range operation.Parameters {
				if parameter.In == "query" {
					documented.queryParams[parameter.Name] = true
				}
			}
			for status := range operation.Responses {
				documented.responses[status] = true
			}
			s.operations[operation.OperationID] = documented
		}
	}

	resource, err := jsonschema.UnmarshalJSON(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	s.compiler = jsonschema.NewCompiler()
	s.compiler.AssertFormat()
	if err := s.compiler.AddResource(specURL, resource); err != nil {
		t.Fatal(err)
	}
	return s
}

func escapePointer(token string) string {
	return strings.ReplaceAll(strings.ReplaceAll(token, "~", "~0"), "/", "~1")
}

// validate validates JSON data against the schema at a JSON pointer of the document.
func (s *spec) validate(t *testing.T, pointer string, data []byte) error {
	t.Helper()
	schema, ok := s.cache[pointer]
	if !ok {
		var err error
		schema, err = s.compiler.Compile(specURL + "#" + pointer)
		if err != nil {
			t.Fatalf("compiling %s: %v", pointer, err)
		}
		s.cache[pointer] = schema
	}
	instance, err := jsonschema.UnmarshalJSON(bytes.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	return schema.Validate(instance)
}

func mustJSON(t *testing.T, value any) []byte {
	t.Helper()
	encoded, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	return encoded
}

type operation struct {
	name        string
	operationID string
	call        func(context.Context, *templr.Client) error
	response    object
	status      int
}

func ignore[T any](_ T, err error) error { return err }

var operations = []operation{
	{"Templates.Create", "createTemplate", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.Create(ctx, templr.CreateTemplateParams{Name: "Welcome", Document: writtenDocumentPayload()}))
	}, savedTemplatePayload(), 201},
	{"Templates.Create/brandKit", "createTemplate", func(ctx context.Context, c *templr.Client) error {
		brandKitID := "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b"
		return ignore(c.Templates.Create(ctx, templr.CreateTemplateParams{Name: "Welcome", Document: writtenDocumentPayload(), BrandKitID: &brandKitID}))
	}, savedTemplatePayload(), 201},
	{"Templates.Update", "updateTemplate", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.Update(ctx, templateID, templr.UpdateTemplateParams{Name: "Welcome", Document: writtenDocumentPayload()}))
	}, savedTemplatePayload(), 200},
	{"Templates.Update/defaultBrandKit", "updateTemplate", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.Update(ctx, templateID, templr.UpdateTemplateParams{DefaultBrandKit: true}))
	}, savedTemplatePayload(), 200},
	{"Templates.List", "listTemplates", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.List(ctx, &templr.ListParams{Cursor: "abc", Limit: 5}))
	}, templateVersionSummaryPagePayload(), 200},
	{"Templates.ListDrafts", "listTemplates", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.ListDrafts(ctx, &templr.ListParams{Limit: 5}))
	}, templateSummaryPagePayload(), 200},
	{"Templates.Get", "getTemplate", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.Get(ctx, templateID))
	}, templateVersionPayload(), 200},
	{"Templates.GetDraft", "getTemplate", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.GetDraft(ctx, templateID))
	}, templatePayload(), 200},
	{"Templates.Render", "renderTemplate", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.Render(ctx, templateID, &templr.RenderParams{Values: map[string]string{"name": "Ada"}}))
	}, renderedTemplatePayload(), 200},
	{"Templates.Render/draft", "renderTemplate", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.Render(ctx, templateID, &templr.RenderParams{Draft: true}))
	}, renderedTemplatePayload(), 200},
	{"Templates.ListVariables", "listTemplateVariables", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.ListVariables(ctx, templateID, nil))
	}, templateVariableListPayload(), 200},
	{"Templates.ListVariables/draft", "listTemplateVariables", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.ListVariables(ctx, templateID, &templr.ListVariablesParams{Draft: true}))
	}, templateVariableListPayload(), 200},
	{"Templates.UpdateVariable", "updateTemplateVariable", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Templates.UpdateVariable(ctx, templateID, "name", templr.UpdateVariableParams{Key: "first_name", ClearFallback: true}))
	}, templateVariablePayload(), 200},
	{"Templates.UpdateVariable/fallback", "updateTemplateVariable", func(ctx context.Context, c *templr.Client) error {
		fallback := "friend"
		return ignore(c.Templates.UpdateVariable(ctx, templateID, "name", templr.UpdateVariableParams{Fallback: &fallback}))
	}, templateVariablePayload(), 200},
	{"Assets.List", "listAssets", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Assets.List(ctx, &templr.ListParams{Cursor: "abc", Limit: 10}))
	}, assetPagePayload(), 200},
	{"Assets.CreateUpload", "createAssetUpload", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Assets.CreateUpload(ctx, templr.CreateUploadParams{ContentType: templr.ImagePNG, SizeBytes: 2048}))
	}, assetUploadPayload(), 201},
	{"Assets.Confirm", "confirmAssetUpload", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Assets.Confirm(ctx, assetID))
	}, assetPayload(), 200},
	{"Assets.Delete", "deleteAsset", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Assets.Delete(ctx, assetID))
	}, deletedPayload(), 200},
	{"Assets.List (folder and search)", "listAssets", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Assets.List(ctx, &templr.ListParams{Folder: folderID, Search: "logo"}))
	}, assetPagePayload(), 200},
	{"Assets.List (root)", "listAssets", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Assets.List(ctx, &templr.ListParams{Folder: "root"}))
	}, assetPagePayload(), 200},
	{"Assets.ImportFromURL", "importAsset", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Assets.ImportFromURL(ctx, templr.ImportAssetParams{
			URL: "https://images.example.com/logo.png", Name: "logo.png", FolderID: folderID, Description: "Company logo",
		}))
	}, assetPayload(), 201},
	{"Assets.Update", "updateAsset", func(ctx context.Context, c *templr.Client) error {
		description, folder := "Company logo", folderID
		return ignore(c.Assets.Update(ctx, assetID, templr.UpdateAssetParams{Description: &description, FolderID: &folder}))
	}, assetPayload(), 200},
	{"Assets.Update (clear)", "updateAsset", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Assets.Update(ctx, assetID, templr.UpdateAssetParams{ClearDescription: true, MoveToRoot: true}))
	}, assetPayload(), 200},
	{"AssetFolders.List", "listAssetFolders", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.AssetFolders.List(ctx))
	}, assetFolderListPayload(), 200},
	{"AuditEvents.List", "listAuditEvents", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.AuditEvents.List(ctx, &templr.ListParams{Cursor: "abc", Limit: 10}))
	}, auditEventPagePayload(), 200},
	{"Payments.List", "listPayments", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.Payments.List(ctx, &templr.ListParams{Cursor: "abc", Limit: 10}))
	}, paymentPagePayload(), 200},
	{"GetOpenAPIDocument", "getOpenApiDocument", func(ctx context.Context, c *templr.Client) error {
		return ignore(c.GetOpenAPIDocument(ctx))
	}, object{"openapi": "3.1.0"}, 200},
}

func TestEveryDocumentedOperationIsCovered(t *testing.T) {
	s := loadSpec(t)
	covered := map[string]bool{}
	for _, op := range operations {
		covered[op.operationID] = true
		if _, ok := s.operations[op.operationID]; !ok {
			t.Errorf("%s is not documented", op.operationID)
		}
	}
	for id := range s.operations {
		if !covered[id] {
			t.Errorf("documented operation %s is not covered by the SDK", id)
		}
	}
}

func TestValidatorRejectsDataThatBreaksTheDocument(t *testing.T) {
	s := loadSpec(t)
	for _, change := range []object{{"sizeBytes": "big"}, {"id": "not-a-uuid"}} {
		asset := assetPayload()
		for key, value := range change {
			asset[key] = value
		}
		if err := s.validate(t, "/components/schemas/Asset", mustJSON(t, asset)); err == nil {
			t.Errorf("expected %v to be rejected", change)
		}
	}
}

func TestSamplesMatchTheDocument(t *testing.T) {
	s := loadSpec(t)
	for component, sample := range samples() {
		t.Run(component, func(t *testing.T) {
			if err := s.validate(t, "/components/schemas/"+component, mustJSON(t, sample)); err != nil {
				t.Error(err)
			}
		})
	}
}

func TestRequestsAndResponsesMatchTheDocument(t *testing.T) {
	s := loadSpec(t)
	for _, op := range operations {
		t.Run(op.name, func(t *testing.T) {
			documented, ok := s.operations[op.operationID]
			if !ok {
				t.Fatalf("%s is not documented", op.operationID)
			}
			client, transport := clientWith(t, jsonReply(op.status, op.response))
			if err := op.call(context.Background(), client); err != nil {
				t.Fatal(err)
			}
			request := transport.only(t)

			// Method and path
			if request.Method != strings.ToUpper(documented.method) {
				t.Errorf("method %s, documented %s", request.Method, documented.method)
			}
			pattern := "^" + regexp.MustCompile(`\\\{[^}]+\\\}`).ReplaceAllString(regexp.QuoteMeta(documented.path), "[^/]+") + "$"
			if !regexp.MustCompile(pattern).MatchString(request.Path) {
				t.Errorf("path %s does not match %s", request.Path, documented.path)
			}

			// Query parameters
			for name := range request.Query {
				if !documented.queryParams[name] {
					t.Errorf("query parameter %q is not documented", name)
				}
			}

			// Body
			prefix := fmt.Sprintf("/paths/%s/%s", escapePointer(documented.path), documented.method)
			if request.Body != "" {
				if !documented.hasBody {
					t.Fatal("the SDK sends a body the document does not describe")
				}
				if err := s.validate(t, prefix+"/requestBody/content/application~1json/schema", []byte(request.Body)); err != nil {
					t.Errorf("request body: %v", err)
				}
			}

			// Response
			if !documented.responses[strconv.Itoa(op.status)] {
				t.Errorf("status %d is not documented", op.status)
			}
			pointer := fmt.Sprintf("%s/responses/%d/content/application~1json/schema", prefix, op.status)
			if err := s.validate(t, pointer, mustJSON(t, op.response)); err != nil {
				t.Errorf("response: %v", err)
			}
		})
	}
}

func TestRenderSendsABodyEvenWithoutValues(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, renderedTemplatePayload()))
	if _, err := client.Templates.Render(context.Background(), templateID, nil); err != nil {
		t.Fatal(err)
	}
	if body := transport.only(t).Body; body != "{}" {
		t.Errorf("body %q, want {}", body)
	}
}

func TestAuthenticationMatchesTheDocument(t *testing.T) {
	s := loadSpec(t)
	client, transport := clientWith(t, jsonReply(200, assetPagePayload()))
	if _, err := client.Assets.List(context.Background(), nil); err != nil {
		t.Fatal(err)
	}
	if got := transport.only(t).Header.Get(s.apiKeyName); got != apiKey {
		t.Errorf("%s header %q, want %q", s.apiKeyName, got, apiKey)
	}
}

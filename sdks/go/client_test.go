package templr_test

import (
	"context"
	"errors"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"reflect"
	"strings"
	"testing"
	"time"

	templr "github.com/SebastianUrdaneguiBisalaya/templr/sdks/go"
)

const templatePath = "/api/v1/templates/" + templateID

var ctx = context.Background()

func TestNewClientRejectsInvalidOptions(t *testing.T) {
	cases := []struct{ apiKey, baseURL string }{
		{" ", baseURL},
		{apiKey, "templr.test"},
		{apiKey, "ftp://templr.test"},
		{apiKey, "/api"},
		{apiKey, ""},
	}
	for _, c := range cases {
		if _, err := templr.NewClient(c.apiKey, c.baseURL); !errors.Is(err, templr.ErrInvalidOptions) {
			t.Errorf("NewClient(%q, %q) error = %v, want ErrInvalidOptions", c.apiKey, c.baseURL, err)
		}
	}
}

func TestStripsTheTrailingSlashAndKeepsAPathPrefix(t *testing.T) {
	transport := &fakeTransport{replies: []reply{jsonReply(200, assetPagePayload())}}
	client, err := templr.NewClient(apiKey, "https://example.com/templr/", templr.WithHTTPClient(&http.Client{Transport: transport}))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := client.Assets.List(ctx, nil); err != nil {
		t.Fatal(err)
	}
	if got := transport.only(t).URL; got != "https://example.com/templr/api/v1/assets" {
		t.Errorf("URL %s", got)
	}
}

func TestSendsTheAPIKeyAndIdentifiesTheSDK(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, assetPagePayload()))
	if _, err := client.Assets.List(ctx, nil); err != nil {
		t.Fatal(err)
	}
	header := transport.only(t).Header
	want := map[string]string{"X-Api-Key": apiKey, "Accept": "application/json", "User-Agent": "templr-go/" + templr.Version, "Content-Type": ""}
	for name, value := range want {
		if got := header.Get(name); got != value {
			t.Errorf("header %s = %q, want %q", name, got, value)
		}
	}
}

func TestListsPublishedTemplates(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, templateVersionSummaryPagePayload()))
	page, err := client.Templates.List(ctx, &templr.ListParams{Cursor: "cursor-1", Limit: 5})
	if err != nil {
		t.Fatal(err)
	}
	if got := transport.only(t).Query; !reflect.DeepEqual(got, map[string]string{"cursor": "cursor-1", "limit": "5"}) {
		t.Errorf("query %v", got)
	}
	if page.Total != 21 || page.NextCursor != "cursor-2" || len(page.Items) != 1 {
		t.Fatalf("page %+v", page)
	}
	item := page.Items[0]
	if item.TemplateID != templateID || !item.PublishedAt.Equal(time.Date(2026, 11, 3, 8, 15, 0, 0, time.UTC)) {
		t.Errorf("item %+v", item)
	}
}

func TestListsDrafts(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, templateSummaryPagePayload()))
	page, err := client.Templates.ListDrafts(ctx, nil)
	if err != nil {
		t.Fatal(err)
	}
	if got := transport.only(t).Query; !reflect.DeepEqual(got, map[string]string{"draft": "true"}) {
		t.Errorf("query %v", got)
	}
	if page.NextCursor != "" || page.Items[0].Name != "Welcome" {
		t.Errorf("page %+v", page)
	}
}

func TestListsTemplatesOldestFirst(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, templateVersionSummaryPagePayload()), jsonReply(200, templateSummaryPagePayload()))
	if _, err := client.Templates.List(ctx, &templr.ListParams{Order: templr.SortAsc}); err != nil {
		t.Fatal(err)
	}
	if _, err := client.Templates.ListDrafts(ctx, &templr.ListParams{Cursor: "cursor-1", Order: templr.SortAsc}); err != nil {
		t.Fatal(err)
	}
	want := []map[string]string{{"order": "asc"}, {"cursor": "cursor-1", "draft": "true", "order": "asc"}}
	for i, request := range transport.requests {
		if !reflect.DeepEqual(request.Query, want[i]) {
			t.Errorf("request %d query %v, want %v", i, request.Query, want[i])
		}
	}
}

func TestAssetListIgnoresTheOrder(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, assetPagePayload()))
	if _, err := client.Assets.List(ctx, &templr.ListParams{Order: templr.SortAsc}); err != nil {
		t.Fatal(err)
	}
	if got := transport.only(t).Query; len(got) != 0 {
		t.Errorf("query %v", got)
	}
}

func TestGetsThePublishedVersionWithItsDocument(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, templateVersionPayload()))
	version, err := client.Templates.Get(ctx, templateID)
	if err != nil {
		t.Fatal(err)
	}
	if request := transport.only(t); request.Path != templatePath || len(request.Query) != 0 {
		t.Errorf("request %+v", request)
	}
	if version.Version != 3 || version.Document.Type != "doc" {
		t.Errorf("version %+v", version)
	}
	paragraph := version.Document.Content[0]
	if !reflect.DeepEqual(paragraph.Attrs, map[string]any{"align": "left", "spacing": nil}) {
		t.Errorf("attrs %v", paragraph.Attrs)
	}
	if paragraph.Content[2].Marks[0].Type != "bold" {
		t.Errorf("marks %v", paragraph.Content[2].Marks)
	}
}

func TestGetsTheDraft(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, templatePayload()))
	template, err := client.Templates.GetDraft(ctx, templateID)
	if err != nil {
		t.Fatal(err)
	}
	if got := transport.only(t).Query; !reflect.DeepEqual(got, map[string]string{"draft": "true"}) {
		t.Errorf("query %v", got)
	}
	if template.ID != templateID || template.UpdatedAt.Year() != 2026 {
		t.Errorf("template %+v", template)
	}
}

func TestRendersWithValues(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, renderedTemplatePayload()))
	email, err := client.Templates.Render(ctx, templateID, &templr.RenderParams{Values: map[string]string{"name": "Ada"}, Draft: true})
	if err != nil {
		t.Fatal(err)
	}
	request := transport.only(t)
	if request.Method != http.MethodPost || request.Path != templatePath+"/render" {
		t.Errorf("request %s %s", request.Method, request.Path)
	}
	if request.Body != `{"values":{"name":"Ada"}}` || request.Header.Get("Content-Type") != "application/json" {
		t.Errorf("body %s, content type %s", request.Body, request.Header.Get("Content-Type"))
	}
	if !reflect.DeepEqual(request.Query, map[string]string{"draft": "true"}) {
		t.Errorf("query %v", request.Query)
	}
	if email.Text != "Hello Ada!" {
		t.Errorf("text %q", email.Text)
	}
}

func TestEscapesIDsInThePath(t *testing.T) {
	client, transport := clientWith(t, jsonReply(404, errorPayload("not_found", "x")))
	if _, err := client.Templates.Get(ctx, "../assets"); !errors.Is(err, templr.ErrNotFound) {
		t.Fatalf("error %v", err)
	}
	if got := transport.only(t).Path; got != "/api/v1/templates/..%2Fassets" {
		t.Errorf("path %s", got)
	}
}

func TestIgnoresUnknownFields(t *testing.T) {
	payload := templateVersionPayload()
	payload["newField"] = 1
	client, _ := clientWith(t, jsonReply(200, payload))
	if _, err := client.Templates.Get(ctx, templateID); err != nil {
		t.Fatal(err)
	}
}

func TestListsTheVariablesOfThePublishedVersion(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, templateVariableListPayload()))
	variables, err := client.Templates.ListVariables(ctx, templateID, nil)
	if err != nil {
		t.Fatal(err)
	}
	request := transport.only(t)
	if request.Path != templatePath+"/variables" || len(request.Query) != 0 {
		t.Errorf("request %+v", request)
	}
	if len(variables) != 2 || variables[0].Key != "name" || variables[0].Fallback == nil || *variables[0].Fallback != "there" || variables[1].Fallback != nil {
		t.Errorf("variables %+v", variables)
	}
}

func TestListsTheVariablesOfTheDraft(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, templateVariableListPayload()))
	if _, err := client.Templates.ListVariables(ctx, templateID, &templr.ListVariablesParams{Draft: true}); err != nil {
		t.Fatal(err)
	}
	if query := transport.only(t).Query; !reflect.DeepEqual(query, map[string]string{"draft": "true"}) {
		t.Errorf("query %v", query)
	}
}

func TestRejectsAVariableWithoutAKey(t *testing.T) {
	client, _ := clientWith(t, jsonReply(200, object{"items": []any{object{"key": "", "fallback": nil}}}))
	_, err := client.Templates.ListVariables(ctx, templateID, nil)
	var unexpected *templr.UnexpectedResponseError
	if !errors.As(err, &unexpected) {
		t.Fatalf("error %v", err)
	}
}

func TestUpdatesAVariable(t *testing.T) {
	fallback := "friend"
	cases := []struct {
		name   string
		params templr.UpdateVariableParams
		body   string
	}{
		{"rename", templr.UpdateVariableParams{Key: "first_name"}, `{"key":"first_name"}`},
		{"fallback", templr.UpdateVariableParams{Fallback: &fallback}, `{"fallback":"friend"}`},
		{"clear fallback", templr.UpdateVariableParams{ClearFallback: true, Fallback: &fallback}, `{"fallback":null}`},
		{"both", templr.UpdateVariableParams{Key: "first_name", Fallback: &fallback}, `{"fallback":"friend","key":"first_name"}`},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			client, transport := clientWith(t, jsonReply(200, templateVariablePayload()))
			variable, err := client.Templates.UpdateVariable(ctx, templateID, "name", c.params)
			if err != nil {
				t.Fatal(err)
			}
			request := transport.only(t)
			if request.Method != http.MethodPatch || request.Path != templatePath+"/variables/name" || request.Body != c.body {
				t.Errorf("request %+v", request)
			}
			if request.Header.Get("Content-Type") != "application/json" {
				t.Errorf("content type %q", request.Header.Get("Content-Type"))
			}
			if variable.Key != "name" {
				t.Errorf("variable %+v", variable)
			}
		})
	}
}

func TestUpdateVariableConflict(t *testing.T) {
	client, _ := clientWith(t, jsonReply(409, errorPayload("conflict", "Another variable already has this key.")))
	_, err := client.Templates.UpdateVariable(ctx, templateID, "name", templr.UpdateVariableParams{Key: "plan"})
	var apiErr *templr.APIError
	if !errors.Is(err, templr.ErrConflict) || !errors.As(err, &apiErr) || apiErr.Code != "conflict" {
		t.Fatalf("error %v", err)
	}
}

// formParts reads a multipart/form-data body into its field names, in order, and their values.
func formParts(t *testing.T, request recorded) ([]string, map[string]string, map[string]string) {
	t.Helper()
	mediaType, params, err := mime.ParseMediaType(request.Header.Get("Content-Type"))
	if err != nil || mediaType != "multipart/form-data" {
		t.Fatalf("content type %q", request.Header.Get("Content-Type"))
	}
	reader := multipart.NewReader(strings.NewReader(request.Body), params["boundary"])
	var names []string
	values, types := map[string]string{}, map[string]string{}
	for {
		part, err := reader.NextPart()
		if errors.Is(err, io.EOF) {
			return names, values, types
		}
		if err != nil {
			t.Fatal(err)
		}
		content, err := io.ReadAll(part)
		if err != nil {
			t.Fatal(err)
		}
		names = append(names, part.FormName())
		values[part.FormName()] = string(content)
		types[part.FormName()] = part.Header.Get("Content-Type")
	}
}

func TestUploadsInOneCall(t *testing.T) {
	client, transport := clientWith(t, jsonReply(201, assetUploadPayload()), reply{status: 204}, jsonReply(200, assetPayload()))
	asset, err := client.Assets.Upload(ctx, []byte("\x89PNG"), templr.ImagePNG)
	if err != nil {
		t.Fatal(err)
	}
	create, bucket, confirm := transport.requests[0], transport.requests[1], transport.requests[2]
	if create.Body != `{"contentType":"image/png","sizeBytes":4}` {
		t.Errorf("create body %s", create.Body)
	}
	if bucket.Method != http.MethodPost || bucket.URL != "https://bucket.example.com/" {
		t.Errorf("bucket request %s %s", bucket.Method, bucket.URL)
	}
	if bucket.Header.Get(templr.APIKeyHeader) != "" {
		t.Error("the bucket request carries the API key")
	}
	names, values, types := formParts(t, bucket)
	if !reflect.DeepEqual(names, []string{"key", "policy", "file"}) {
		t.Errorf("form fields %v", names)
	}
	if values["key"] != "assets/logo.png" || values["file"] != "\x89PNG" || types["file"] != "image/png" {
		t.Errorf("form values %v, types %v", values, types)
	}
	if confirm.Path != "/api/v1/assets/"+assetID+"/confirm" || asset.ID != assetID {
		t.Errorf("confirm %+v, asset %+v", confirm, asset)
	}
}

func TestUploadFailsWhenTheBucketRejectsTheFile(t *testing.T) {
	client, transport := clientWith(t, jsonReply(201, assetUploadPayload()), reply{status: 403, body: "<Error><Code>AccessDenied</Code></Error>"})
	_, err := client.Assets.Upload(ctx, []byte{1}, templr.ImagePNG)
	var uploadErr *templr.UploadError
	if !errors.As(err, &uploadErr) || uploadErr.Code != templr.CodeUploadFailed || uploadErr.StatusCode != 403 || !strings.Contains(uploadErr.Body, "AccessDenied") {
		t.Fatalf("error %v", err)
	}
	if len(transport.requests) != 2 {
		t.Errorf("sent %d requests, want 2 (no confirm)", len(transport.requests))
	}
}

func TestUploadConnectionError(t *testing.T) {
	cause := errors.New("connection refused")
	client, _ := clientWith(t, jsonReply(201, assetUploadPayload()), reply{err: cause})
	_, err := client.Assets.Upload(ctx, []byte{1}, templr.ImagePNG)
	var connErr *templr.ConnectionError
	if !errors.As(err, &connErr) || !errors.Is(err, cause) {
		t.Fatalf("error %v", err)
	}
}

func TestUploadFlow(t *testing.T) {
	client, transport := clientWith(t, jsonReply(201, assetUploadPayload()), jsonReply(200, assetPayload()))
	upload, err := client.Assets.CreateUpload(ctx, templr.CreateUploadParams{ContentType: templr.ImagePNG, SizeBytes: 2048})
	if err != nil {
		t.Fatal(err)
	}
	asset, err := client.Assets.Confirm(ctx, upload.AssetID)
	if err != nil {
		t.Fatal(err)
	}
	create, confirm := transport.requests[0], transport.requests[1]
	if create.Body != `{"contentType":"image/png","sizeBytes":2048}` {
		t.Errorf("create body %s", create.Body)
	}
	if confirm.Method != http.MethodPost || confirm.Path != "/api/v1/assets/"+assetID+"/confirm" || confirm.Body != "" {
		t.Errorf("confirm %+v", confirm)
	}
	if upload.Upload.Fields["key"] != "assets/logo.png" || !upload.ExpiresAt.Equal(time.Date(2026, 11, 4, 9, 10, 0, 0, time.UTC)) {
		t.Errorf("upload %+v", upload)
	}
	if asset.SizeBytes != 2048 || asset.Name == nil || *asset.Name != "logo.png" {
		t.Errorf("asset %+v", asset)
	}
}

func TestSendsTheFileName(t *testing.T) {
	client, transport := clientWith(t, jsonReply(201, assetUploadPayload()), reply{status: 204}, jsonReply(200, assetPayload()))
	if _, err := client.Assets.Upload(ctx, []byte("\x89PNG"), templr.ImagePNG, templr.WithFileName("logo.png")); err != nil {
		t.Fatal(err)
	}
	if body := transport.requests[0].Body; body != `{"contentType":"image/png","sizeBytes":4,"name":"logo.png"}` {
		t.Errorf("create body %s", body)
	}
}

func TestReadsAssetsWithoutAFileName(t *testing.T) {
	older := assetPayload()
	delete(older, "name")
	client, _ := clientWith(t, jsonReply(200, older))
	asset, err := client.Assets.Confirm(ctx, assetID)
	if err != nil {
		t.Fatal(err)
	}
	if asset.Name != nil {
		t.Errorf("name %q", *asset.Name)
	}
}

func TestReadsAssetsOfOlderInstances(t *testing.T) {
	older := assetPayload()
	for _, field := range []string{"previewUrl", "folderId", "description", "width", "height"} {
		delete(older, field)
	}
	client, _ := clientWith(t, jsonReply(200, older))
	asset, err := client.Assets.Confirm(ctx, assetID)
	if err != nil {
		t.Fatal(err)
	}
	if asset.PreviewURL != asset.URL || asset.FolderID != nil || asset.Description != nil || asset.Width != nil || asset.Height != nil {
		t.Errorf("asset %+v", asset)
	}
}

func TestListsAssetsByFolderAndSearch(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, assetPagePayload()), jsonReply(200, templateVersionSummaryPagePayload()))
	if _, err := client.Assets.List(ctx, &templr.ListParams{Folder: "root", Search: "logo"}); err != nil {
		t.Fatal(err)
	}
	if _, err := client.Templates.List(ctx, &templr.ListParams{Folder: "root", Search: "logo"}); err != nil {
		t.Fatal(err)
	}
	if got := transport.requests[0].Query; got["folder"] != "root" || got["search"] != "logo" {
		t.Errorf("asset query %v", got)
	}
	if got := transport.requests[1].Query; got["folder"] != "" || got["search"] != "" {
		t.Errorf("template query %v", got)
	}
}

func TestImportsAndUpdatesAssets(t *testing.T) {
	client, transport := clientWith(t, jsonReply(201, assetPayload()), jsonReply(200, assetPayload()))
	if _, err := client.Assets.ImportFromURL(ctx, templr.ImportAssetParams{URL: "https://images.example.com/logo.png"}); err != nil {
		t.Fatal(err)
	}
	if _, err := client.Assets.Update(ctx, assetID, templr.UpdateAssetParams{MoveToRoot: true}); err != nil {
		t.Fatal(err)
	}
	imported, updated := transport.requests[0], transport.requests[1]
	if imported.Path != "/api/v1/assets/import" || imported.Body != `{"url":"https://images.example.com/logo.png"}` {
		t.Errorf("import %+v", imported)
	}
	if updated.Method != http.MethodPatch || updated.Body != `{"folderId":null}` {
		t.Errorf("update %+v", updated)
	}
}

func TestListsAssetFolders(t *testing.T) {
	client, _ := clientWith(t, jsonReply(200, assetFolderListPayload()))
	folders, err := client.AssetFolders.List(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if len(folders) != 1 || folders[0].Name != "Summer sale" || folders[0].AssetCount != 3 {
		t.Errorf("folders %+v", folders)
	}
}

func TestListsAndDeletesAssets(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, assetPagePayload()), jsonReply(200, deletedPayload()))
	page, err := client.Assets.List(ctx, nil)
	if err != nil || page.Total != 1 {
		t.Fatalf("page %+v, error %v", page, err)
	}
	deleted, err := client.Assets.Delete(ctx, assetID)
	if err != nil || deleted.ID != assetID {
		t.Fatalf("deleted %+v, error %v", deleted, err)
	}
	if transport.requests[1].Method != http.MethodDelete {
		t.Errorf("method %s", transport.requests[1].Method)
	}
}

func TestListsAuditEvents(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, auditEventPagePayload()))
	page, err := client.AuditEvents.List(ctx, &templr.ListParams{Limit: 10})
	if err != nil {
		t.Fatal(err)
	}
	request := transport.only(t)
	if request.Path != "/api/v1/audit-events" || !reflect.DeepEqual(request.Query, map[string]string{"limit": "10"}) {
		t.Errorf("request %s %v", request.Path, request.Query)
	}
	event := page.Items[0]
	if event.Action != "template.updated" || event.Actor.Type != "user" || !event.ResourceExists || event.Metadata["name"] != "Welcome" {
		t.Errorf("event %+v", event)
	}
	if !event.CreatedAt.Equal(time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)) {
		t.Errorf("createdAt %v", event.CreatedAt)
	}
}

func TestIteratesOverEveryAuditEvent(t *testing.T) {
	second := auditEventPayload()
	second["id"] = "second"
	client, transport := clientWith(t,
		jsonReply(200, object{"items": []any{auditEventPayload()}, "nextCursor": "next", "total": 2}),
		jsonReply(200, object{"items": []any{second}, "nextCursor": nil, "total": 2}),
	)
	var ids []string
	for event, err := range client.AuditEvents.ListAll(ctx, 1) {
		if err != nil {
			t.Fatal(err)
		}
		ids = append(ids, event.ID)
	}
	if !reflect.DeepEqual(ids, []string{"8f7e6d5c-4b3a-4291-8f7e-6d5c4b3a2918", "second"}) {
		t.Errorf("ids %v", ids)
	}
	if cursor := transport.requests[1].Query["cursor"]; cursor != "next" {
		t.Errorf("second cursor %q", cursor)
	}
}

func TestStopsIteratingAtTheFirstError(t *testing.T) {
	client, _ := clientWith(t, jsonReply(403, errorPayload("forbidden", "This API key does not allow this action.")))
	var errs []error
	for _, err := range client.AuditEvents.ListAll(ctx, 0) {
		errs = append(errs, err)
	}
	if len(errs) != 1 || !errors.Is(errs[0], templr.ErrForbidden) {
		t.Errorf("errors %v", errs)
	}
}

func TestListsPayments(t *testing.T) {
	client, transport := clientWith(t, jsonReply(200, paymentPagePayload()))
	page, err := client.Payments.List(ctx, &templr.ListParams{Limit: 10})
	if err != nil {
		t.Fatal(err)
	}
	request := transport.only(t)
	if request.Path != "/api/v1/payments" || !reflect.DeepEqual(request.Query, map[string]string{"limit": "10"}) {
		t.Errorf("request %s %v", request.Path, request.Query)
	}
	payment := page.Items[0]
	if payment.Status != "approved" || payment.Amount != 19.9 || payment.AmountRefunded != 0 || payment.Currency != "USD" {
		t.Errorf("payment %+v", payment)
	}
	if payment.CardLastFourDigits == nil || *payment.CardLastFourDigits != "4242" || payment.PaymentMethodID == nil || *payment.PaymentMethodID != "visa" {
		t.Errorf("card %v %v", payment.PaymentMethodID, payment.CardLastFourDigits)
	}
	if payment.PaidAt == nil || !payment.PaidAt.Equal(time.Date(2026, 12, 1, 10, 0, 5, 0, time.UTC)) {
		t.Errorf("paidAt %v", payment.PaidAt)
	}
	if payment.ReceiptURL == nil || *payment.ReceiptURL != "https://app.example.com/subscription?receipt=3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a" {
		t.Errorf("receiptUrl %v", payment.ReceiptURL)
	}
}

func TestReadsPaymentsWithoutAReceipt(t *testing.T) {
	pending := paymentPayload()
	pending["status"], pending["paidAt"], pending["receiptUrl"] = "pending", nil, nil
	client, _ := clientWith(t, jsonReply(200, object{"items": []any{pending}, "nextCursor": nil, "total": 1}))
	page, err := client.Payments.List(ctx, nil)
	if err != nil {
		t.Fatal(err)
	}
	if payment := page.Items[0]; payment.PaidAt != nil || payment.ReceiptURL != nil {
		t.Errorf("payment %+v", payment)
	}
}

func TestIteratesOverEveryPayment(t *testing.T) {
	second := paymentPayload()
	second["id"] = "second"
	client, transport := clientWith(t,
		jsonReply(200, object{"items": []any{paymentPayload()}, "nextCursor": "next", "total": 2}),
		jsonReply(200, object{"items": []any{second}, "nextCursor": nil, "total": 2}),
	)
	var ids []string
	for payment, err := range client.Payments.ListAll(ctx, 1) {
		if err != nil {
			t.Fatal(err)
		}
		ids = append(ids, payment.ID)
	}
	if !reflect.DeepEqual(ids, []string{"3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a", "second"}) {
		t.Errorf("ids %v", ids)
	}
	if cursor := transport.requests[1].Query["cursor"]; cursor != "next" {
		t.Errorf("second cursor %q", cursor)
	}
}

func TestGetsTheOpenAPIDocument(t *testing.T) {
	client, _ := clientWith(t, jsonReply(200, object{"openapi": "3.1.0"}))
	document, err := client.GetOpenAPIDocument(ctx)
	if err != nil || document["openapi"] != "3.1.0" {
		t.Fatalf("document %v, error %v", document, err)
	}
}

func TestMapsErrorStatuses(t *testing.T) {
	cases := []struct {
		status   int
		code     string
		sentinel error
	}{
		{400, "validation_error", templr.ErrBadRequest},
		{401, "unauthorized", templr.ErrUnauthorized},
		{403, "forbidden", templr.ErrForbidden},
		{404, "not_found", templr.ErrNotFound},
		{409, "upload_missing", templr.ErrConflict},
		{413, "payload_too_large", templr.ErrPayloadTooLarge},
		{422, "invalid_document", templr.ErrUnprocessable},
		{429, "rate_limited", templr.ErrRateLimited},
		{500, "render_failed", templr.ErrServer},
		{503, "storage_not_configured", templr.ErrServer},
	}
	for _, c := range cases {
		client, _ := clientWith(t, jsonReply(c.status, errorPayload(c.code, "Nope.", "a", "b")))
		_, err := client.Templates.Get(ctx, templateID)
		if !errors.Is(err, c.sentinel) {
			t.Errorf("%d: error %v does not match %v", c.status, err, c.sentinel)
		}
		if c.sentinel != templr.ErrNotFound && errors.Is(err, templr.ErrNotFound) {
			t.Errorf("%d: error matches ErrNotFound", c.status)
		}
		var apiErr *templr.APIError
		if !errors.As(err, &apiErr) {
			t.Fatalf("%d: error %T is not an APIError", c.status, err)
		}
		if apiErr.StatusCode != c.status || apiErr.Code != c.code || apiErr.Message != "Nope." || !reflect.DeepEqual(apiErr.Issues, []string{"a", "b"}) {
			t.Errorf("%d: %+v", c.status, apiErr)
		}
	}
}

func TestRateLimitCarriesRetryAfter(t *testing.T) {
	r := jsonReply(429, errorPayload("rate_limited", "Slow down."))
	r.headers = map[string]string{"Retry-After": "12"}
	client, _ := clientWith(t, r)
	_, err := client.Templates.Get(ctx, templateID)
	var apiErr *templr.APIError
	if !errors.As(err, &apiErr) || apiErr.RetryAfter != 12*time.Second {
		t.Fatalf("error %v", err)
	}
}

func TestErrorWithoutATemplrBody(t *testing.T) {
	client, _ := clientWith(t, reply{status: 502, body: "<html>Bad gateway</html>"})
	_, err := client.Templates.Get(ctx, templateID)
	var apiErr *templr.APIError
	if !errors.As(err, &apiErr) || apiErr.Code != templr.CodeUnknownError || len(apiErr.Issues) != 0 || !errors.Is(err, templr.ErrServer) {
		t.Fatalf("error %v", err)
	}
}

func TestUnexpectedSuccessBody(t *testing.T) {
	for _, body := range []string{`{"id":"only"}`, `ok`, `{"id":1}`} {
		client, _ := clientWith(t, reply{status: 200, body: body})
		_, err := client.Templates.Get(ctx, templateID)
		var unexpected *templr.UnexpectedResponseError
		if !errors.As(err, &unexpected) || unexpected.Code != templr.CodeUnexpectedResponse || unexpected.Body != body || unexpected.StatusCode != 200 {
			t.Errorf("body %s: error %v", body, err)
		}
	}
}

func TestTimeout(t *testing.T) {
	transport := &fakeTransport{roundTrip: func(req *http.Request) (*http.Response, error) {
		<-req.Context().Done()
		return nil, req.Context().Err()
	}}
	client, err := templr.NewClient(apiKey, baseURL, templr.WithHTTPClient(&http.Client{Transport: transport}), templr.WithTimeout(10*time.Millisecond))
	if err != nil {
		t.Fatal(err)
	}
	_, err = client.Templates.Get(ctx, templateID)
	var connErr *templr.ConnectionError
	if !errors.As(err, &connErr) || !connErr.Timeout() || connErr.Code != templr.CodeTimeout {
		t.Fatalf("error %v", err)
	}
}

func TestCallerContextErrorsAreReturnedAsIs(t *testing.T) {
	canceled, cancel := context.WithCancel(ctx)
	cancel()
	client, _ := clientWith(t, reply{err: errors.New("unreachable")})
	if _, err := client.Templates.Get(canceled, templateID); !errors.Is(err, context.Canceled) {
		t.Fatalf("error %v", err)
	}
}

func TestConnectionError(t *testing.T) {
	cause := errors.New("connection refused")
	client, _ := clientWith(t, reply{err: cause})
	_, err := client.Templates.Get(ctx, templateID)
	var connErr *templr.ConnectionError
	if !errors.As(err, &connErr) || connErr.Code != templr.CodeConnectionError || connErr.Timeout() || !errors.Is(err, cause) {
		t.Fatalf("error %v", err)
	}
}

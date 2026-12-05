package templr_test

// Sample API responses, in the JSON shape the API sends; validated against the OpenAPI document.

type object = map[string]any

const (
	templateID  = "2b0f3a0e-6a1c-4d43-9a57-1f1f6b7d5e01"
	versionID   = "6d7c8b9a-0e1f-4a2b-8c3d-4e5f6a7b8c9d"
	workspaceID = "9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d"
	assetID     = "0c1d2e3f-4a5b-4c6d-8e7f-8a9b0c1d2e3f"
	folderID    = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d"
)

func documentPayload() object {
	return object{
		"type": "doc",
		"content": []any{
			object{
				"type":  "paragraph",
				"attrs": object{"align": "left", "spacing": nil},
				"content": []any{
					object{"type": "text", "text": "Hello "},
					object{"type": "placeholder", "attrs": object{"key": "name", "fallback": "there"}},
					object{"type": "text", "text": "!", "marks": []any{object{"type": "bold"}}},
				},
			},
		},
	}
}

func templateSummaryPayload() object {
	return object{
		"id": templateID, "workspaceId": workspaceID, "name": "Welcome",
		"createdAt": "2026-11-01T10:00:00.000Z", "updatedAt": "2026-11-02T12:30:00.000Z",
	}
}

func templatePayload() object {
	t := templateSummaryPayload()
	t["document"] = documentPayload()
	t["brandKitId"] = nil
	return t
}

// writtenDocumentPayload is a document as clients write it: it matches the document model.
func writtenDocumentPayload() object {
	return object{
		"type": "doc",
		"content": []any{
			object{
				"type": "paragraph",
				"content": []any{
					object{"type": "text", "text": "Hello "},
					object{"type": "variable", "attrs": object{"key": "name", "fallback": "there"}},
					object{"type": "text", "text": "!", "marks": []any{object{"type": "bold"}}},
				},
			},
		},
	}
}

func savedTemplatePayload() object {
	t := templatePayload()
	t["document"] = writtenDocumentPayload()
	t["editorUrl"] = "https://templr.example.com/templates/" + templateID
	return t
}

func templateVersionSummaryPayload() object {
	return object{
		"id": versionID, "templateId": templateID, "workspaceId": workspaceID, "name": "Welcome",
		"version": 3, "publishedAt": "2026-11-03T08:15:00.000Z",
	}
}

func templateVersionPayload() object {
	v := templateVersionSummaryPayload()
	v["document"] = documentPayload()
	return v
}

func templateVersionSummaryPagePayload() object {
	return object{"items": []any{templateVersionSummaryPayload()}, "nextCursor": "cursor-2", "total": 21}
}

func templateSummaryPagePayload() object {
	return object{"items": []any{templateSummaryPayload()}, "nextCursor": nil, "total": 1}
}

func renderedTemplatePayload() object {
	return object{"html": "<!DOCTYPE html><html><body>Hello Ada!</body></html>", "text": "Hello Ada!"}
}

func templateVariablePayload() object {
	return object{"key": "name", "fallback": "there"}
}

func templateVariableListPayload() object {
	return object{"items": []any{templateVariablePayload(), object{"key": "plan", "fallback": nil}}}
}

func assetPayload() object {
	return object{
		"id": assetID, "workspaceId": workspaceID, "contentType": "image/png", "name": "logo.png", "sizeBytes": 2048,
		"url": "https://cdn.example.com/assets/logo.png", "createdAt": "2026-11-04T09:00:00.000Z",
		"previewUrl": "https://cdn.example.com/assets/logo.preview.webp",
		"folderId":   nil, "description": nil, "width": 128, "height": 64,
	}
}

func assetFolderPayload() object {
	return object{
		"id": folderID, "workspaceId": workspaceID, "name": "Summer sale", "assetCount": 3,
		"createdAt": "2026-11-04T09:00:00.000Z", "updatedAt": "2026-11-04T09:00:00.000Z",
	}
}

func assetFolderListPayload() object {
	return object{"items": []any{assetFolderPayload()}}
}

func assetPagePayload() object {
	return object{"items": []any{assetPayload()}, "nextCursor": nil, "total": 1}
}

func assetUploadPayload() object {
	return object{
		"assetId":   assetID,
		"expiresAt": "2026-11-04T09:10:00.000Z",
		"upload":    object{"url": "https://bucket.example.com/", "fields": object{"key": "assets/logo.png", "policy": "abc"}},
		"url":       "https://cdn.example.com/assets/logo.png",
	}
}

func deletedPayload() object {
	return object{"id": assetID}
}

func auditEventPayload() object {
	return object{
		"id": "8f7e6d5c-4b3a-4291-8f7e-6d5c4b3a2918", "action": "template.updated", "actor": object{"id": "user-1", "type": "user"},
		"resourceType": "template", "resourceId": templateID, "resourceExists": true,
		"metadata": object{"documentChanged": true, "name": "Welcome"}, "createdAt": "2026-12-01T10:00:00.000Z",
	}
}

func auditEventPagePayload() object {
	return object{"items": []any{auditEventPayload()}, "nextCursor": nil, "total": 1}
}

func paymentPayload() object {
	return object{
		"id": "3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a", "status": "approved", "amount": 19.9, "amountRefunded": 0, "currency": "USD",
		"paymentMethodId": "visa", "cardLastFourDigits": "4242", "paidAt": "2026-12-01T10:00:05.000Z", "createdAt": "2026-12-01T10:00:00.000Z",
		"receiptUrl": "https://app.example.com/subscription?receipt=3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a",
	}
}

func paymentPagePayload() object {
	return object{"items": []any{paymentPayload()}, "nextCursor": nil, "total": 1}
}

func errorPayload(code, message string, issues ...string) object {
	if issues == nil {
		issues = []string{}
	}
	return object{"error": object{"code": code, "message": message, "issues": issues}}
}

// samples has one sample per component schema of the OpenAPI document, by component name.
func samples() map[string]object {
	return map[string]object{
		"Asset":                      assetPayload(),
		"AssetFolder":                assetFolderPayload(),
		"AssetFolderList":            assetFolderListPayload(),
		"AssetPage":                  assetPagePayload(),
		"AssetUpload":                assetUploadPayload(),
		"AuditEvent":                 auditEventPayload(),
		"AuditEventPage":             auditEventPagePayload(),
		"Payment":                    paymentPayload(),
		"PaymentPage":                paymentPagePayload(),
		"Deleted":                    deletedPayload(),
		"Error":                      errorPayload("validation_error", "Invalid body.", "values.name: expected string"),
		"RenderedTemplate":           renderedTemplatePayload(),
		"SavedTemplate":              savedTemplatePayload(),
		"Template":                   templatePayload(),
		"TemplateDocumentModel":      writtenDocumentPayload(),
		"TemplateDocument":           documentPayload(),
		"TemplateSummary":            templateSummaryPayload(),
		"TemplateSummaryPage":        templateSummaryPagePayload(),
		"TemplateVariable":           templateVariablePayload(),
		"TemplateVariableList":       templateVariableListPayload(),
		"TemplateVersion":            templateVersionPayload(),
		"TemplateVersionSummary":     templateVersionSummaryPayload(),
		"TemplateVersionSummaryPage": templateVersionSummaryPagePayload(),
	}
}

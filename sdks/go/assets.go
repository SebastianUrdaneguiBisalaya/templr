package templr

import (
	"context"
	"net/http"
)

// AssetsService uploads, lists, searches, describes, moves and deletes the
// images of the workspace.
//
// [AssetsService.Upload] uploads an image in one call. It takes three steps,
// which can also be run one by one: [AssetsService.CreateUpload], sending the
// file to the returned presigned URL, then [AssetsService.Confirm].
type AssetsService struct {
	client *Client
}

// CreateUploadParams are the options of [AssetsService.CreateUpload].
type CreateUploadParams struct {
	// ContentType is the image type.
	ContentType ImageContentType `json:"contentType"`
	// SizeBytes is the exact size of the file, in bytes (at most 5 MiB).
	SizeBytes int64 `json:"sizeBytes"`
	// Name is the file name shown in the workspace audit log, e.g. "logo.png"
	// (at most 255 characters). Empty sends none.
	Name string `json:"name,omitempty"`
}

// UploadOption configures [AssetsService.Upload].
type UploadOption func(*CreateUploadParams)

// WithFileName sets the file name shown in the workspace audit log, e.g.
// "logo.png".
func WithFileName(name string) UploadOption {
	return func(params *CreateUploadParams) {
		params.Name = name
	}
}

// ImportAssetParams are the options of [AssetsService.ImportFromURL].
type ImportAssetParams struct {
	// URL is the public http or https URL of the image.
	URL string `json:"url"`
	// Name is the file name (at most 255 characters). Empty uses the last
	// segment of the URL's path.
	Name string `json:"name,omitempty"`
	// FolderID is the folder to store it in. Empty stores it at the root.
	FolderID string `json:"folderId,omitempty"`
	// Description is what the image shows, used as its alt text (at most 500
	// characters). Empty sends none.
	Description string `json:"description,omitempty"`
}

// UpdateAssetParams are the changes of [AssetsService.Update]; set at least one.
type UpdateAssetParams struct {
	// Description is the new description, used as the alt text. Nil keeps the
	// current one.
	Description *string
	// ClearDescription removes the description. It takes precedence over
	// Description.
	ClearDescription bool
	// FolderID is the folder to move the image to. Nil keeps the current one.
	FolderID *string
	// MoveToRoot moves the image out of every folder. It takes precedence over
	// FolderID.
	MoveToRoot bool
}

type assetPage struct{ Page[Asset] }

func (p *assetPage) validate() error {
	return validatePage(&p.Page, (*Asset).validate)
}

// List lists the confirmed images, newest first: every image, those of
// [ListParams.Folder], and only those matching [ListParams.Search]. It
// requires a read or write API key. params may be nil. It returns an error
// matching [ErrNotFound] when the folder does not exist.
func (s *AssetsService) List(ctx context.Context, params *ListParams) (*Page[Asset], error) {
	var page assetPage
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/assets", query: listQueryOf(params, false, false, true)}, &page); err != nil {
		return nil, err
	}
	return &page.Page, nil
}

// ImportFromURL uploads an image from a public URL: the server downloads it
// (PNG, JPEG, GIF or WebP, at most 5 MiB) and stores it with its size in
// pixels and a preview. It requires a write API key.
//
// It returns an error matching [ErrBadRequest] when the URL is refused (e.g.
// a private address) or is not such an image, and [ErrNotFound] when the
// folder does not exist.
func (s *AssetsService) ImportFromURL(ctx context.Context, params ImportAssetParams) (*Asset, error) {
	var asset Asset
	if err := s.client.send(ctx, request{method: http.MethodPost, path: "/api/v1/assets/import", body: params}, &asset); err != nil {
		return nil, err
	}
	return &asset, nil
}

// Update changes the description of an image, moves it to another folder, or
// both. It requires a write API key. It returns an error matching
// [ErrBadRequest] when params changes nothing, and [ErrNotFound] when the
// image or the folder does not exist.
func (s *AssetsService) Update(ctx context.Context, assetID string, params UpdateAssetParams) (*Asset, error) {
	body := map[string]any{}
	if params.ClearDescription {
		body["description"] = nil
	} else if params.Description != nil {
		body["description"] = *params.Description
	}
	if params.MoveToRoot {
		body["folderId"] = nil
	} else if params.FolderID != nil {
		body["folderId"] = *params.FolderID
	}
	var asset Asset
	if err := s.client.send(ctx, request{method: http.MethodPatch, path: "/api/v1/assets/" + pathID(assetID), body: body}, &asset); err != nil {
		return nil, err
	}
	return &asset, nil
}

// Upload uploads an image: it starts the upload, sends the file to the
// storage bucket and confirms it, then returns the image with its public URL.
// content is the image, at most 5 MiB; [WithFileName] sends its file name.
// It requires a write API key.
//
// It returns an error matching [ErrPayloadTooLarge] when the file is larger
// than 5 MiB, and an [*UploadError] when the storage bucket rejects the file.
func (s *AssetsService) Upload(ctx context.Context, content []byte, contentType ImageContentType, options ...UploadOption) (*Asset, error) {
	params := CreateUploadParams{ContentType: contentType, SizeBytes: int64(len(content))}
	for _, option := range options {
		option(&params)
	}
	upload, err := s.CreateUpload(ctx, params)
	if err != nil {
		return nil, err
	}
	if err := s.client.upload(ctx, upload.Upload, content, contentType); err != nil {
		return nil, err
	}
	return s.Confirm(ctx, upload.AssetID)
}

// CreateUpload starts an image upload. It requires a write API key.
//
// Send Upload.Fields, then the file as the last field, as
// multipart/form-data to Upload.URL before ExpiresAt; then call
// [AssetsService.Confirm].
func (s *AssetsService) CreateUpload(ctx context.Context, params CreateUploadParams) (*AssetUpload, error) {
	var upload AssetUpload
	if err := s.client.send(ctx, request{method: http.MethodPost, path: "/api/v1/assets", body: params}, &upload); err != nil {
		return nil, err
	}
	return &upload, nil
}

// Confirm confirms an upload once the file is uploaded and returns the image
// with its public URL. Confirming twice is harmless. It requires a write API
// key. It returns an error matching [ErrConflict] when the file is not
// uploaded yet, and [ErrNotFound] when the upload does not exist.
func (s *AssetsService) Confirm(ctx context.Context, assetID string) (*Asset, error) {
	var asset Asset
	if err := s.client.send(ctx, request{method: http.MethodPost, path: "/api/v1/assets/" + pathID(assetID) + "/confirm"}, &asset); err != nil {
		return nil, err
	}
	return &asset, nil
}

// Delete deletes an image. Templates that use it will show a broken image.
// It requires a write API key. It returns an error matching [ErrNotFound]
// when the image does not exist.
func (s *AssetsService) Delete(ctx context.Context, assetID string) (*Deleted, error) {
	var deleted Deleted
	if err := s.client.send(ctx, request{method: http.MethodDelete, path: "/api/v1/assets/" + pathID(assetID)}, &deleted); err != nil {
		return nil, err
	}
	return &deleted, nil
}

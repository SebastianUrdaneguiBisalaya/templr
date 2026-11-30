package templr

import (
	"context"
	"net/http"
)

// AssetsService uploads, lists and deletes the images of the workspace.
//
// Uploading takes three steps: [AssetsService.CreateUpload], sending the file
// to the returned presigned URL, then [AssetsService.Confirm].
type AssetsService struct {
	client *Client
}

// CreateUploadParams are the options of [AssetsService.CreateUpload].
type CreateUploadParams struct {
	// ContentType is the image type.
	ContentType ImageContentType `json:"contentType"`
	// SizeBytes is the exact size of the file, in bytes (at most 5 MiB).
	SizeBytes int64 `json:"sizeBytes"`
}

type assetPage struct{ Page[Asset] }

func (p *assetPage) validate() error {
	return validatePage(&p.Page, (*Asset).validate)
}

// List lists the confirmed images, newest first. It requires a read or write
// API key. params may be nil.
func (s *AssetsService) List(ctx context.Context, params *ListParams) (*Page[Asset], error) {
	var page assetPage
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/assets", query: listQuery(params, false)}, &page); err != nil {
		return nil, err
	}
	return &page.Page, nil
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

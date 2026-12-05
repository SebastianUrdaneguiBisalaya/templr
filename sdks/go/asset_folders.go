package templr

import (
	"context"
	"fmt"
	"net/http"
)

// AssetFoldersService lists the folders that group the images of the
// workspace.
type AssetFoldersService struct {
	client *Client
}

type assetFolderList struct {
	Items []AssetFolder `json:"items"`
}

func (l *assetFolderList) validate() error {
	for i := range l.Items {
		if err := l.Items[i].validate(); err != nil {
			return fmt.Errorf("items[%d]: %w", i, err)
		}
	}
	return nil
}

// List lists every folder by name, with how many images each holds. It
// requires a read or write API key.
func (s *AssetFoldersService) List(ctx context.Context) ([]AssetFolder, error) {
	var list assetFolderList
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/asset-folders"}, &list); err != nil {
		return nil, err
	}
	return list.Items, nil
}

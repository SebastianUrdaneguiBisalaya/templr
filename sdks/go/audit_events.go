package templr

import (
	"context"
	"iter"
	"net/http"
)

// AuditEventsService reads the audit log of the workspace: who did what,
// newest first. It requires an API key with the audit grant. In the cloud
// only the events within the audit history of the workspace owner's plan are
// listed.
type AuditEventsService struct {
	client *Client
}

type auditEventPage struct{ Page[AuditEvent] }

func (p *auditEventPage) validate() error {
	return validatePage(&p.Page, (*AuditEvent).validate)
}

// List lists one page of events, newest first. params may be nil; its Order
// is ignored.
func (s *AuditEventsService) List(ctx context.Context, params *ListParams) (*Page[AuditEvent], error) {
	var page auditEventPage
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/audit-events", query: listQuery(params, false, false)}, &page); err != nil {
		return nil, err
	}
	return &page.Page, nil
}

// ListAll iterates over every event, newest first, requesting the next page
// when the previous one is used up. limit is the number of events per
// request, from 1 to 100; zero uses the API default (20). The iteration stops
// at the first error, which it yields with a zero event.
//
//	for event, err := range client.AuditEvents.ListAll(ctx, 100) {
//		if err != nil {
//			return err
//		}
//		fmt.Println(event.Action)
//	}
func (s *AuditEventsService) ListAll(ctx context.Context, limit int) iter.Seq2[AuditEvent, error] {
	return func(yield func(AuditEvent, error) bool) {
		params := ListParams{Limit: limit}
		for {
			page, err := s.List(ctx, &params)
			if err != nil {
				yield(AuditEvent{}, err)
				return
			}
			for _, event := range page.Items {
				if !yield(event, nil) {
					return
				}
			}
			if page.NextCursor == "" {
				return
			}
			params.Cursor = page.NextCursor
		}
	}
}

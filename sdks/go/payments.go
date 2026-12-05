package templr

import (
	"context"
	"iter"
	"net/http"
)

// PaymentsService reads the payments of the workspace owner's subscription,
// newest first, each with the link to its receipt in the app. It requires an
// API key with the billing grant, which only the workspace owner can give.
type PaymentsService struct {
	client *Client
}

type paymentPage struct{ Page[Payment] }

func (p *paymentPage) validate() error {
	return validatePage(&p.Page, (*Payment).validate)
}

// List lists one page of payments, newest first. params may be nil; its Order
// is ignored.
func (s *PaymentsService) List(ctx context.Context, params *ListParams) (*Page[Payment], error) {
	var page paymentPage
	if err := s.client.send(ctx, request{method: http.MethodGet, path: "/api/v1/payments", query: listQuery(params, false, false)}, &page); err != nil {
		return nil, err
	}
	return &page.Page, nil
}

// ListAll iterates over every payment, newest first, requesting the next page
// when the previous one is used up. limit is the number of payments per
// request, from 1 to 100; zero uses the API default (20). The iteration stops
// at the first error, which it yields with a zero payment.
//
//	for payment, err := range client.Payments.ListAll(ctx, 100) {
//		if err != nil {
//			return err
//		}
//		fmt.Println(payment.Status)
//	}
func (s *PaymentsService) ListAll(ctx context.Context, limit int) iter.Seq2[Payment, error] {
	return func(yield func(Payment, error) bool) {
		params := ListParams{Limit: limit}
		for {
			page, err := s.List(ctx, &params)
			if err != nil {
				yield(Payment{}, err)
				return
			}
			for _, payment := range page.Items {
				if !yield(payment, nil) {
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

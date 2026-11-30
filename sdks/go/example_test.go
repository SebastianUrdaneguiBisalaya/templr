package templr_test

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"time"

	templr "github.com/SebastianUrdaneguiBisalaya/templr/sdks/go"
)

// exampleClient returns a client whose requests are answered by a fake
// server, so the examples run without a Templr instance. In your code, use
// templr.NewClient(os.Getenv("TEMPLR_API_KEY"), "https://templr.example.com").
func exampleClient(replies ...reply) *templr.Client {
	client, err := templr.NewClient(apiKey, baseURL, templr.WithHTTPClient(&http.Client{Transport: &fakeTransport{replies: replies}}))
	if err != nil {
		log.Fatal(err)
	}
	return client
}

func ExampleNewClient() {
	client, err := templr.NewClient("tmpl_...", "https://templr.example.com", templr.WithTimeout(10*time.Second))
	if err != nil {
		log.Fatal(err)
	}
	_ = client
}

func ExampleTemplatesService_Render() {
	client := exampleClient(jsonReply(200, renderedTemplatePayload()))

	email, err := client.Templates.Render(context.Background(), templateID, &templr.RenderParams{
		Values: map[string]string{"name": "Ada"},
	})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(email.Text)
	// Output: Hello Ada!
}

func ExampleTemplatesService_List() {
	client := exampleClient(jsonReply(200, templateVersionSummaryPagePayload()), jsonReply(200, object{"items": []any{}, "nextCursor": nil, "total": 21}))

	params := &templr.ListParams{Limit: 100}
	for {
		page, err := client.Templates.List(context.Background(), params)
		if err != nil {
			log.Fatal(err)
		}
		for _, version := range page.Items {
			fmt.Println(version.Name, version.Version)
		}
		if page.NextCursor == "" {
			break
		}
		params.Cursor = page.NextCursor
	}
	// Output: Welcome 3
}

func ExampleAPIError() {
	client := exampleClient(jsonReply(404, errorPayload("not_found", "Template not found.")))

	_, err := client.Templates.Render(context.Background(), templateID, nil)

	var apiErr *templr.APIError
	switch {
	case errors.Is(err, templr.ErrNotFound):
		fmt.Println("not found")
	case errors.As(err, &apiErr):
		fmt.Println(apiErr.StatusCode, apiErr.Code, apiErr.Message)
	}
	// Output: not found
}

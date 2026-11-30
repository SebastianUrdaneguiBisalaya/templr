// Package templr is the official Go client for the Templr REST API.
//
// Templr is a self-hosted email template editor. Use this package to list,
// get and render the templates your team designs in Templr, and to manage the
// images they use. Templr does not send emails: render a template, then send
// the HTML and text with the email provider you already use.
//
// Every request is authenticated with a workspace API key and scoped to that
// workspace. Keep the key secret and use it only on your server.
//
//	client, err := templr.NewClient(os.Getenv("TEMPLR_API_KEY"), "https://templr.example.com")
//	if err != nil {
//		log.Fatal(err)
//	}
//	email, err := client.Templates.Render(ctx, templateID, &templr.RenderParams{
//		Values: map[string]string{"name": "Ada"},
//	})
//
// # Errors
//
// Errors returned by the API are [*APIError] values with the HTTP status and
// the machine-readable Code, Message and Issues sent by the API. Match them
// by status with [errors.Is] and the sentinel errors ([ErrNotFound],
// [ErrRateLimited]...), or read their fields with [errors.As]. Network
// failures and timeouts are [*ConnectionError] values; success responses
// the client does not understand are [*UnexpectedResponseError] values.
package templr

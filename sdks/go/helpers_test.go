package templr_test

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"sync"
	"testing"

	templr "github.com/SebastianUrdaneguiBisalaya/templr/sdks/go"
)

const (
	baseURL = "https://templr.test"
	apiKey  = "tmpl_test_key"
)

// recorded is a request the client sent.
type recorded struct {
	Method string
	URL    string
	Path   string
	Query  map[string]string
	Header http.Header
	Body   string
}

// reply is what the fake server answers: a response, or an error from the transport.
type reply struct {
	status  int
	body    string
	headers map[string]string
	err     error
}

func jsonReply(status int, body any) reply {
	encoded, err := json.Marshal(body)
	if err != nil {
		panic(err)
	}
	return reply{status: status, body: string(encoded)}
}

// fakeTransport records requests and answers from a queue, so tests never touch the network.
type fakeTransport struct {
	mu       sync.Mutex
	replies  []reply
	requests []recorded
	// roundTrip, when set, answers every request instead of the queue.
	roundTrip func(*http.Request) (*http.Response, error)
}

func (f *fakeTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	var body []byte
	if req.Body != nil {
		body, _ = io.ReadAll(req.Body)
	}
	query := map[string]string{}
	for name, values := range req.URL.Query() {
		query[name] = values[0]
	}

	f.mu.Lock()
	f.requests = append(f.requests, recorded{
		Method: req.Method, URL: req.URL.String(), Path: req.URL.EscapedPath(), Query: query, Header: req.Header.Clone(), Body: string(body),
	})
	if f.roundTrip != nil {
		f.mu.Unlock()
		return f.roundTrip(req)
	}
	if len(f.replies) == 0 {
		f.mu.Unlock()
		return nil, errors.New("no reply queued for this request")
	}
	r := f.replies[0]
	f.replies = f.replies[1:]
	f.mu.Unlock()

	if r.err != nil {
		return nil, r.err
	}
	header := http.Header{"Content-Type": {"application/json"}}
	for name, value := range r.headers {
		header.Set(name, value)
	}
	return &http.Response{StatusCode: r.status, Header: header, Body: io.NopCloser(bytes.NewBufferString(r.body)), Request: req}, nil
}

// clientWith returns a client that answers with the given replies, and its fake transport.
func clientWith(t *testing.T, replies ...reply) (*templr.Client, *fakeTransport) {
	t.Helper()
	transport := &fakeTransport{replies: replies}
	client, err := templr.NewClient(apiKey, baseURL, templr.WithHTTPClient(&http.Client{Transport: transport}))
	if err != nil {
		t.Fatal(err)
	}
	return client, transport
}

// only returns the only request the client sent.
func (f *fakeTransport) only(t *testing.T) recorded {
	t.Helper()
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.requests) != 1 {
		t.Fatalf("expected one request, got %d", len(f.requests))
	}
	return f.requests[0]
}

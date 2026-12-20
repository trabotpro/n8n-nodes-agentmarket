# Changelog

## 0.2.5

- Keeps the 24 commercial operations from 0.2.4.
- Adds an optional Local TEST Base URL limited to loopback HTTP and Direct mode.
- Rejects other hosts, paths, credentials in the URL, and ports outside 1024-65535.
- Does not send a RapidAPI key to a TEST URL.
- Does not follow redirects on credential tests or operation calls.

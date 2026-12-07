import urllib.request
import json
import sys

import os
api_key = os.environ["CLAUDE_API_KEY"]
headers = {
    "x-api-key": api_key,
    "anthropic-version": "2023-06-01",
    "content-type": "application/json"
}

payload = {
    "model": "claude-haiku-4-5-20251001",
    "max_tokens": 1024,
    "messages": [
        {
            "role": "user",
            "content": "Hello, this is a test. Please reply with 'API is working!'"
        }
    ]
}

req = urllib.request.Request(
    "https://api.anthropic.com/v1/messages",
    data=json.dumps(payload).encode('utf-8'),
    headers=headers,
    method='POST'
)

try:
    with urllib.request.urlopen(req) as response:
        status = response.getcode()
        body = response.read().decode('utf-8')
        data = json.loads(body)
        print(f"Status Code: {status}")
        print("Success:", data["content"][0]["text"])
        sys.exit(0)
except urllib.error.HTTPError as e:
    print(f"Status Code: {e.code}")
    print("Error:", e.read().decode('utf-8'))
    sys.exit(1)
except Exception as e:
    print(f"Exception: {e}")
    sys.exit(1)

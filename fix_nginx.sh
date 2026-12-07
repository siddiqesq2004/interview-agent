#!/bin/bash
python3 << 'PYEOF'
filepath = '/etc/nginx/sites-available/interview-agent'
with open(filepath, 'r') as f:
    content = f.read()

old = """        proxy_pass http://127.0.0.1:9005;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;"""

new = """        proxy_pass http://127.0.0.1:9005;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";"""

if old in content:
    content = content.replace(old, new)
    with open(filepath, 'w') as f:
        f.write(content)
    print('SUCCESS: WebSocket headers added!')
else:
    print('ERROR: Could not find target block. May already be fixed.')
PYEOF

nginx -t && systemctl reload nginx
echo "NGINX reloaded successfully!"

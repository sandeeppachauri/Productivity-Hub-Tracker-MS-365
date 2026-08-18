#!/bin/bash
# Stop Productivity Hub servers (Mac) — only kills our ports, not all node
for PORT in 4242 4243; do
  PID=$(lsof -ti tcp:$PORT)
  if [ ! -z "$PID" ]; then
    echo "Stopping port $PORT (PID $PID)"
    kill -9 $PID
  fi
done
echo "✅ Servers stopped"

#!/bin/bash
PRODUCTIVITY="$HOME/Claude/productivity"
mkdir -p "$PRODUCTIVITY/logs"

# Kill only our servers on ports 4242/4243
for PORT in 4242 4243; do
  PID=$(lsof -ti tcp:$PORT)
  if [ ! -z "$PID" ]; then
    echo "Stopping process on port $PORT (PID $PID)"
    kill -9 $PID 2>/dev/null
  fi
done

sleep 2

# Start server in background
nohup node "$PRODUCTIVITY/server.js" \
  > "$PRODUCTIVITY/logs/server.log" \
  2> "$PRODUCTIVITY/logs/server-error.log" &

echo "⏳ Starting server..."
sleep 4

# Check status
NC4242=$(nc -z 127.0.0.1 4242 2>/dev/null && echo "✅ RUNNING" || echo "❌ NOT RUNNING")
NC4243=$(nc -z 127.0.0.1 4243 2>/dev/null && echo "✅ RUNNING" || echo "❌ NOT RUNNING")

echo ""
echo "=== Productivity Hub Server Status ==="
echo "HTTP  server (4242): $NC4242"
echo "HTTPS server (4243): $NC4243"
echo ""
cat "$PRODUCTIVITY/logs/server.log"
if [ -s "$PRODUCTIVITY/logs/server-error.log" ]; then
  echo "--- errors ---"
  cat "$PRODUCTIVITY/logs/server-error.log"
fi

if nc -z 127.0.0.1 4243 2>/dev/null; then
  echo ""
  echo "✅ Done! Open hub.html in your browser:"
  echo "   open $PRODUCTIVITY/hub.html"
fi

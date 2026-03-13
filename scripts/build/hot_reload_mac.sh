#!/bin/sh
# Rebuilds the python package everytime a change is made to one of the python files.
# This will result in vite also restarting.
last_run_time=0
while sleep 1; do
    # Find the most recently updated Python file
    if [ "$(uname)" = "Darwin" ]; then
        # macOS
        most_recent_file=$(find . -name '*.py' -exec stat -f "%m %N" {} + | sort -n | tail -1 | cut -f2- -d" ")
        most_recent_time=$(stat -f "%m" "$most_recent_file")
    else
        # Linux
        most_recent_file=$(find . -name '*.py' -exec stat -c "%Y %n" {} + | sort -n | tail -1 | cut -f2- -d" ")
        most_recent_time=$(stat -c "%Y" "$most_recent_file")
    fi
    
    if [ "$most_recent_time" -gt "$last_run_time" ]; then
        last_run_time=$most_recent_time
        echo "File changed: $most_recent_file - triggering rebuild..."
        python3 scripts/build/build_package.py
    fi
done
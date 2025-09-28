#!/bin/sh

# Rebuilds the python package every time a change is made to one of the python files in src/python.
# This will result in vite also restarting.

last_run_time=0

while sleep 1; do
    # Find the most recently updated Python file in src/python
    most_recent_file=$(find src/python -name '*.py' -printf '%T@ %p
' | sort -n | tail -1 | cut -f2- -d" ")
    
    # Check if any Python files were found
    if [ -n "$most_recent_file" ]; then
        most_recent_time=$(stat -c %Y "$most_recent_file")
        if [ "$most_recent_time" -gt "$last_run_time" ]; then
            last_run_time=$most_recent_time
            python scripts/build/build_package.py
        fi
    fi
done

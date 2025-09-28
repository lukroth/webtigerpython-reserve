# Rebuilds the python package every time a change is made to one of the python files in src/python.
# This will result in vite also restarting.

$lastRunTime = 0

while ($true) {
    Start-Sleep -Seconds 1

    # Find the most recently updated Python file in src/python
    $mostRecentFile = Get-ChildItem -Path ".\src\python" -Recurse  -Filter '*.py' | 
                      Sort-Object LastWriteTime -Descending | 
                      Select-Object -First 1

    # Check if any Python files were found
    if ($mostRecentFile) {
        $mostRecentTime = [int64]$mostRecentFile.LastWriteTime.Ticks

        if ($mostRecentTime -gt $lastRunTime) {
            $lastRunTime = $mostRecentTime
            python scripts/build/build_package.py
        }
    }
}

/*
 * Empty program compiled with -sFORCE_FILESYSTEM=1 purely to pull in
 * Emscripten's real MEMFS implementation and its FS runtime methods, so
 * fileWorker.ts can call Module.FS.* directly for correct POSIX filesystem
 * semantics (symlinks, stat, mode bits) without reimplementing them by hand.
 */
int main() {
    return 0;
}

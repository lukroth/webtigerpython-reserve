import os
import requests
import tarfile


def download_file(url, dest_folder):
    if not os.path.exists(dest_folder):
        # Create the destination folder if it doesn't exist
        os.makedirs(dest_folder)

    # Get the filename from the URL
    filename = os.path.join(dest_folder, url.split('/')[-1])

    # Download the file
    response = requests.get(url, stream=True)
    if response.status_code == 200:
        with open(filename, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        print(f"Downloaded: {filename}")
    else:
        print(f"Failed to download file: {response.status_code}")

    return filename


def extract_file(filepath, dest_folder):
    with tarfile.open(filepath, 'r:bz2') as tar:
        tar.extractall(path=dest_folder)
        print(f"Extracted files to: {dest_folder}")
    os.remove(filepath)


def main():
    url = "https://github.com/pyodide/pyodide/releases/download/0.27.5/pyodide-0.27.5.tar.bz2"
    dest_folder = "./public"  # Change this to your desired destination folder

    # Download the file
    downloaded_file = download_file(url, dest_folder)

    # Extract the file
    extract_file(downloaded_file, dest_folder)


if __name__ == "__main__":
    main()

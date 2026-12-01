#!/usr/bin/env python3
"""Set a video's custom thumbnail (YouTube Data API thumbnails.set).

usage:
  python3 pipeline/set_thumbnail.py <video_id> <image.png|jpg>

The image must be under 2 MB (it is re-encoded as JPEG here when it is not). YouTube answers 403 until the channel
is verified (Studio, Settings, Channel, Feature eligibility: phone verification); this script then says so and
exits 3, and the thumbnail has to be set by hand in Studio. Credentials as pipeline/youtube_upload.py (never printed).
Exit 0: set. Exit 3: refused because the channel is not verified. Exit 1: another error.
"""
import io, json, sys, urllib.error, urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from youtube_upload import access_token  # noqa: E402

URL = "https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId={}&uploadType=media"


def jpeg_under_2mb(path):
    data = Path(path).read_bytes()
    if len(data) < 2_000_000 and path.lower().endswith((".jpg", ".jpeg")):
        return data, "image/jpeg"
    from PIL import Image
    im = Image.open(path).convert("RGB")
    for q in (92, 88, 82, 75):
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=q)
        if buf.tell() < 2_000_000:
            return buf.getvalue(), "image/jpeg"
    sys.exit("could not get the image under 2 MB")


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(1)
    vid, img = sys.argv[1], sys.argv[2]
    body, ctype = jpeg_under_2mb(img)
    req = urllib.request.Request(URL.format(vid), data=body, method="POST",
                                 headers={"Authorization": f"Bearer {access_token()}", "Content-Type": ctype})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            print(json.dumps(json.load(r).get("items", []), indent=1))
            print(f"thumbnail set on {vid}")
    except urllib.error.HTTPError as e:
        msg = e.read().decode(errors="replace")[:400]
        if e.code == 403:
            print(f"refused (403): the channel is not verified for custom thumbnails. Set it by hand in Studio. {msg}", file=sys.stderr)
            sys.exit(3)
        print(f"error {e.code}: {msg}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()

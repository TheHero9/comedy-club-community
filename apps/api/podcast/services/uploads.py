"""What an uploaded file really is, decided from its bytes.

`Content-Type` and the file name are typed by whoever sends the request. Django's
`ImageField` checks the content only in a FORM, never on `save()`.
"""

from __future__ import annotations

from PIL import Image

EXTENSIONS = {"PNG": ".png", "JPEG": ".jpg", "WEBP": ".webp"}

# A tiny file can declare enormous dimensions and exhaust memory for whoever
# opens it. The largest phone screenshots are under 5 megapixels.
MAX_PIXELS = 40_000_000


class NotAnImageError(ValueError):
    pass


def image_extension(file) -> str:
    """The extension that matches the content, or `NotAnImageError`."""
    try:
        # `formats` keeps every other (less tested) Pillow parser out of reach.
        with Image.open(file, formats=tuple(EXTENSIONS)) as image:
            kind = image.format
            if image.width * image.height > MAX_PIXELS:
                raise NotAnImageError("too many pixels")
            image.verify()
    except NotAnImageError:
        raise
    except Exception as exc:  # Pillow raises many types on hostile bytes
        raise NotAnImageError(type(exc).__name__) from exc
    finally:
        file.seek(0)
    return EXTENSIONS[kind]

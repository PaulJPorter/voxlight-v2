#!/usr/bin/env python3
"""Extract text from a PDF file. Reads from stdin (binary), writes text to stdout."""
import sys
import io
from pypdf import PdfReader

def main():
    pdf_data = sys.stdin.buffer.read()
    reader = PdfReader(io.BytesIO(pdf_data))
    text_parts = []
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text_parts.append(page_text)
    print("\n\n".join(text_parts))

if __name__ == "__main__":
    main()

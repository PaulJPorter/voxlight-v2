"""Export reference sheets as professional PDF documents.

Usage:
    echo '{"project_title":"...","type":"characters","items":[...],"output_path":"/path/to/out.pdf"}' | python export_reference_sheet.py

Returns JSON: {"pdf_path": "/path/to/output.pdf"}
"""
import json
import sys
import os

from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor, white
from reportlab.platypus import (
    SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer,
    Image as RLImage, PageBreak, KeepTogether,
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from reportlab.platypus.flowables import HRFlowable


# ── Palette ──────────────────────────────────────────────
DARK_BG = HexColor("#1C1B19")
AMBER = HexColor("#D4A843")
AMBER_LIGHT = HexColor("#E8C96A")
WARM_GRAY = HexColor("#3A3835")
LIGHT_TEXT = HexColor("#E8E4DC")
MID_TEXT = HexColor("#A09A90")
WHITE = white
PAGE_BG = HexColor("#F5F3EF")


def _styles():
    """Build a dict of ParagraphStyles used across all sheet types."""
    base = getSampleStyleSheet()
    return {
        "cover_title": ParagraphStyle(
            "CoverTitle", parent=base["Title"],
            fontSize=28, leading=34, textColor=DARK_BG, alignment=TA_CENTER,
            spaceAfter=8,
        ),
        "cover_subtitle": ParagraphStyle(
            "CoverSubtitle", parent=base["Normal"],
            fontSize=12, leading=16, textColor=MID_TEXT, alignment=TA_CENTER,
            spaceAfter=4,
        ),
        "cover_count": ParagraphStyle(
            "CoverCount", parent=base["Normal"],
            fontSize=10, leading=14, textColor=MID_TEXT, alignment=TA_CENTER,
        ),
        "entity_name": ParagraphStyle(
            "EntityName", parent=base["Title"],
            fontSize=20, leading=24, textColor=DARK_BG,
            spaceAfter=4, fontName="Helvetica-Bold",
        ),
        "badge": ParagraphStyle(
            "Badge", parent=base["Normal"],
            fontSize=9, leading=12, textColor=AMBER,
            fontName="Helvetica-Bold", spaceAfter=6,
        ),
        "section_header": ParagraphStyle(
            "SectionHeader", parent=base["Normal"],
            fontSize=10, leading=13, textColor=AMBER,
            fontName="Helvetica-Bold", spaceBefore=10, spaceAfter=4,
        ),
        "body": ParagraphStyle(
            "Body", parent=base["Normal"],
            fontSize=9, leading=13, textColor=HexColor("#333330"),
            spaceAfter=6,
        ),
        "small": ParagraphStyle(
            "Small", parent=base["Normal"],
            fontSize=8, leading=11, textColor=MID_TEXT,
        ),
        "footer": ParagraphStyle(
            "Footer", parent=base["Normal"],
            fontSize=7, leading=9, textColor=MID_TEXT, alignment=TA_CENTER,
        ),
        "table_header": ParagraphStyle(
            "TableHeader", parent=base["Normal"],
            fontSize=8, leading=11, textColor=WHITE,
            fontName="Helvetica-Bold",
        ),
        "table_cell": ParagraphStyle(
            "TableCell", parent=base["Normal"],
            fontSize=8, leading=11, textColor=HexColor("#333330"),
        ),
        "category_header": ParagraphStyle(
            "CategoryHeader", parent=base["Title"],
            fontSize=14, leading=18, textColor=DARK_BG,
            fontName="Helvetica-Bold", spaceBefore=16, spaceAfter=8,
        ),
        "empty_msg": ParagraphStyle(
            "EmptyMsg", parent=base["Normal"],
            fontSize=12, leading=16, textColor=MID_TEXT, alignment=TA_CENTER,
            spaceBefore=60,
        ),
    }


def _footer(canvas, doc, project_title):
    """Draw page footer with page number, project title, and confidential."""
    canvas.saveState()
    canvas.setFillColor(MID_TEXT)
    canvas.setFont("Helvetica", 7)
    w, h = letter
    y = 0.4 * inch
    canvas.drawString(0.75 * inch, y, f"{project_title}")
    canvas.drawCentredString(w / 2, y, f"Page {doc.page}")
    canvas.drawRightString(w - 0.75 * inch, y, "Confidential")
    canvas.restoreState()


def _placeholder_image(width, height):
    """Create a dark placeholder rectangle with a silhouette hint."""
    from reportlab.graphics.shapes import Drawing, Rect, Circle, Ellipse
    d = Drawing(width, height)
    d.add(Rect(0, 0, width, height, fillColor=WARM_GRAY, strokeColor=None))
    # Simple silhouette: head + shoulders
    cx, cy = width / 2, height * 0.55
    head_r = min(width, height) * 0.12
    d.add(Circle(cx, cy, head_r, fillColor=AMBER, strokeColor=None, fillOpacity=0.3))
    d.add(Ellipse(cx, cy - head_r * 1.8, head_r * 1.6, head_r * 1.0,
                  fillColor=AMBER, strokeColor=None, fillOpacity=0.2))
    return d


def _get_image_or_placeholder(image_path, width, height):
    """Return an RLImage if the file exists, else a placeholder Drawing."""
    if image_path and os.path.exists(image_path):
        try:
            img = RLImage(image_path, width=width, height=height)
            img.hAlign = "CENTER"
            return img
        except Exception:
            pass
    return _placeholder_image(width, height)


# ── Cover Page ───────────────────────────────────────────
def _cover_page(story, styles, project_title, sheet_type, count):
    story.append(Spacer(1, 2 * inch))
    story.append(HRFlowable(width="40%", thickness=2, color=AMBER, spaceAfter=20))
    story.append(Paragraph(project_title, styles["cover_title"]))
    labels = {
        "characters": "Character Reference Sheets",
        "locations": "Location Reference Sheets",
        "props": "Props &amp; Elements Reference",
    }
    story.append(Paragraph(labels.get(sheet_type, "Reference Sheets"), styles["cover_subtitle"]))
    story.append(Spacer(1, 8))
    story.append(Paragraph(f"{count} {'items' if count != 1 else 'item'}", styles["cover_count"]))
    story.append(Spacer(1, 0.5 * inch))
    story.append(HRFlowable(width="40%", thickness=2, color=AMBER, spaceBefore=20))
    story.append(PageBreak())


# ── Character Sheets ─────────────────────────────────────
def _build_characters(data, output_path):
    project_title = data.get("project_title", "Untitled")
    items = data.get("items", [])
    styles = _styles()

    doc = SimpleDocTemplate(
        output_path, pagesize=letter,
        leftMargin=0.75 * inch, rightMargin=0.75 * inch,
        topMargin=0.6 * inch, bottomMargin=0.7 * inch,
    )

    story = []
    _cover_page(story, styles, project_title, "characters", len(items))

    pw = letter[0] - 1.5 * inch  # page width minus margins
    img_w = pw * 0.32
    img_h = img_w * 1.3  # portrait aspect

    for item in items:
        name = item.get("name", "Unnamed")
        role = (item.get("role") or "").capitalize()
        traits = item.get("traits") or ""
        description = item.get("description") or ""
        backstory = item.get("backstory") or ""
        image_path = item.get("image_path") or ""
        variant_label = item.get("variantLabel") or ""
        parent_name = item.get("parentName") or ""

        # Left column: image
        img = _get_image_or_placeholder(image_path, img_w, img_h)

        # Right column content
        right_parts = []
        right_parts.append(Paragraph(name, styles["entity_name"]))
        if role:
            right_parts.append(Paragraph(f"&#9679; {role}", styles["badge"]))
        if variant_label:
            right_parts.append(Paragraph(f"Variant: {variant_label}" + (f" (of {parent_name})" if parent_name else ""), styles["small"]))
            right_parts.append(Spacer(1, 4))
        if traits:
            right_parts.append(Paragraph("TRAITS", styles["section_header"]))
            right_parts.append(Paragraph(traits, styles["body"]))
        if description:
            right_parts.append(Paragraph("DESCRIPTION", styles["section_header"]))
            right_parts.append(Paragraph(description, styles["body"]))

        right_col = right_parts

        # Two-column layout via Table
        col_gap = 0.2 * inch
        right_w = pw - img_w - col_gap
        t = Table(
            [[img, right_col]],
            colWidths=[img_w, right_w],
            hAlign="LEFT",
        )
        t.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ]))
        story.append(t)

        # Backstory below
        if backstory:
            story.append(Spacer(1, 10))
            story.append(Paragraph("BACKSTORY", styles["section_header"]))
            story.append(Paragraph(backstory, styles["body"]))

        story.append(PageBreak())

    doc.build(story, onFirstPage=lambda c, d: _footer(c, d, project_title),
              onLaterPages=lambda c, d: _footer(c, d, project_title))


# ── Location Sheets ──────────────────────────────────────
def _build_locations(data, output_path):
    project_title = data.get("project_title", "Untitled")
    items = data.get("items", [])
    styles = _styles()

    doc = SimpleDocTemplate(
        output_path, pagesize=letter,
        leftMargin=0.75 * inch, rightMargin=0.75 * inch,
        topMargin=0.6 * inch, bottomMargin=0.7 * inch,
    )

    story = []
    _cover_page(story, styles, project_title, "locations", len(items))

    pw = letter[0] - 1.5 * inch
    img_w = pw
    img_h = 3 * inch

    for item in items:
        name = item.get("name", "Unnamed")
        time_of_day = item.get("timeOfDay") or ""
        mood = item.get("mood") or ""
        description = item.get("description") or ""
        era = item.get("era") or ""
        image_path = item.get("image_path") or ""
        variant_label = item.get("variantLabel") or ""
        parent_name = item.get("parentName") or ""
        scenes = item.get("scenes") or []

        # Full-width image at top
        img = _get_image_or_placeholder(image_path, img_w, img_h)
        story.append(img)
        story.append(Spacer(1, 12))

        # Name
        story.append(Paragraph(name, styles["entity_name"]))

        # Badges row
        badges = []
        if time_of_day:
            badges.append(time_of_day.upper())
        if mood:
            badges.append(mood.upper())
        if era:
            badges.append(era.upper())
        if badges:
            story.append(Paragraph(" &nbsp;&#9679;&nbsp; ".join(badges), styles["badge"]))

        if variant_label:
            story.append(Paragraph(f"Variant: {variant_label}" + (f" (of {parent_name})" if parent_name else ""), styles["small"]))
            story.append(Spacer(1, 4))

        if description:
            story.append(Paragraph("DESCRIPTION", styles["section_header"]))
            story.append(Paragraph(description, styles["body"]))

        if scenes:
            story.append(Paragraph("SCENES", styles["section_header"]))
            for s in scenes:
                story.append(Paragraph(f"&#8226; {s}", styles["body"]))

        story.append(PageBreak())

    doc.build(story, onFirstPage=lambda c, d: _footer(c, d, project_title),
              onLaterPages=lambda c, d: _footer(c, d, project_title))


# ── Props Sheets ─────────────────────────────────────────
def _build_props(data, output_path):
    project_title = data.get("project_title", "Untitled")
    items = data.get("items", [])
    styles = _styles()

    doc = SimpleDocTemplate(
        output_path, pagesize=letter,
        leftMargin=0.75 * inch, rightMargin=0.75 * inch,
        topMargin=0.6 * inch, bottomMargin=0.7 * inch,
    )

    story = []

    if not items:
        _cover_page(story, styles, project_title, "props", 0)
        story.append(Paragraph(
            "No breakdown elements found.<br/>Run Script Breakdown to populate props.",
            styles["empty_msg"],
        ))
        doc.build(story, onFirstPage=lambda c, d: _footer(c, d, project_title),
                  onLaterPages=lambda c, d: _footer(c, d, project_title))
        return

    # Group by category
    categories = {}
    for item in items:
        cat = (item.get("category") or "OTHER").upper()
        categories.setdefault(cat, []).append(item)

    total = len(items)
    _cover_page(story, styles, project_title, "props", total)

    # Category order
    cat_order = [
        "PROPS", "VEHICLES", "WARDROBE", "SPECIAL EFFECTS",
        "MAKEUP", "ANIMALS", "STUNTS", "EXTRAS", "OTHER",
    ]
    sorted_cats = sorted(categories.keys(), key=lambda c: cat_order.index(c) if c in cat_order else 99)

    pw = letter[0] - 1.5 * inch

    for cat in sorted_cats:
        elems = categories[cat]
        story.append(Paragraph(cat, styles["category_header"]))

        # Table header
        header = [
            Paragraph("NAME", styles["table_header"]),
            Paragraph("DESCRIPTION", styles["table_header"]),
            Paragraph("QTY", styles["table_header"]),
            Paragraph("SCENE", styles["table_header"]),
        ]
        rows = [header]

        for el in elems:
            rows.append([
                Paragraph(el.get("name", ""), styles["table_cell"]),
                Paragraph(el.get("description", "") or "—", styles["table_cell"]),
                Paragraph(str(el.get("quantity", 1)), styles["table_cell"]),
                Paragraph(el.get("sceneHeading", "") or "—", styles["table_cell"]),
            ])

        col_widths = [pw * 0.25, pw * 0.42, pw * 0.08, pw * 0.25]
        t = Table(rows, colWidths=col_widths, hAlign="LEFT", repeatRows=1)
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), DARK_BG),
            ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("GRID", (0, 0), (-1, -1), 0.5, HexColor("#D0CCC4")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [PAGE_BG, WHITE]),
        ]))
        story.append(t)
        story.append(Spacer(1, 12))

    doc.build(story, onFirstPage=lambda c, d: _footer(c, d, project_title),
              onLaterPages=lambda c, d: _footer(c, d, project_title))


# ── Main ─────────────────────────────────────────────────
def main():
    input_data = json.loads(sys.stdin.read())
    output_path = input_data.get("output_path", "/tmp/reference_sheet.pdf")
    sheet_type = input_data.get("type", "characters")

    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    builders = {
        "characters": _build_characters,
        "locations": _build_locations,
        "props": _build_props,
    }

    builder = builders.get(sheet_type)
    if not builder:
        print(json.dumps({"error": f"Unknown type: {sheet_type}"}), file=sys.stderr)
        sys.exit(1)

    builder(input_data, output_path)
    print(json.dumps({"pdf_path": output_path}))


if __name__ == "__main__":
    main()

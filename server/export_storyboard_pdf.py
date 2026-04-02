"""Export storyboard frames as a professional PDF contact sheet.

Usage:
    echo '{"project_title":"...","frames":[{"scene_number":1,"shot_number":1,"image_path":"/path/to/img.png","description":"...","shot_size":"MEDIUM","camera_angle":"EYE-LEVEL","camera_movement":"STATIC","shot_type":"MASTER"},...]}' | python export_storyboard_pdf.py

Returns JSON: {"pdf_path": "/path/to/output.pdf"}
"""
import json
import sys
import os
import io

from reportlab.lib.pagesizes import letter, landscape
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor, black, white
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image as RLImage, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER


def build_pdf(data: dict, output_path: str):
    project_title = data.get("project_title", "Untitled")
    frames = data.get("frames", [])
    
    doc = SimpleDocTemplate(
        output_path,
        pagesize=landscape(letter),
        leftMargin=0.5 * inch,
        rightMargin=0.5 * inch,
        topMargin=0.5 * inch,
        bottomMargin=0.5 * inch,
    )
    
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle(
        "StoryboardTitle",
        parent=styles["Title"],
        fontSize=18,
        leading=22,
        textColor=HexColor("#1a1a1a"),
        spaceAfter=6,
    )
    
    subtitle_style = ParagraphStyle(
        "StoryboardSubtitle",
        parent=styles["Normal"],
        fontSize=9,
        textColor=HexColor("#666666"),
        spaceAfter=12,
    )
    
    cell_desc_style = ParagraphStyle(
        "CellDesc",
        parent=styles["Normal"],
        fontSize=7,
        leading=9,
        textColor=HexColor("#333333"),
    )
    
    cell_tech_style = ParagraphStyle(
        "CellTech",
        parent=styles["Normal"],
        fontSize=6,
        leading=7.5,
        textColor=HexColor("#888888"),
    )
    
    cell_header_style = ParagraphStyle(
        "CellHeader",
        parent=styles["Normal"],
        fontSize=7,
        leading=9,
        textColor=HexColor("#1a1a1a"),
        fontName="Helvetica-Bold",
    )
    
    story = []
    
    # Title
    story.append(Paragraph(f"{project_title} — Storyboard", title_style))
    story.append(Paragraph(f"{len(frames)} frames", subtitle_style))
    
    # Build grid: 3 columns x 2 rows per page = 6 frames per page
    cols = 3
    rows_per_page = 2
    frames_per_page = cols * rows_per_page
    
    # Available dimensions
    page_w = landscape(letter)[0] - 1 * inch
    page_h = landscape(letter)[1] - 1.5 * inch  # Account for title on first page
    
    cell_w = page_w / cols
    cell_h = page_h / rows_per_page
    img_h = cell_h * 0.65
    img_w = cell_w - 0.2 * inch
    
    for page_start in range(0, len(frames), frames_per_page):
        page_frames = frames[page_start:page_start + frames_per_page]
        
        # Build rows
        table_data = []
        row_heights = []
        
        for row_start in range(0, len(page_frames), cols):
            row_frames = page_frames[row_start:row_start + cols]
            
            # Pad row if needed
            while len(row_frames) < cols:
                row_frames.append(None)
            
            cells = []
            for frame in row_frames:
                if frame is None:
                    cells.append("")
                    continue
                
                cell_parts = []
                
                # Header
                scene_num = frame.get("scene_number", "?")
                shot_num = frame.get("shot_number", "?")
                cell_parts.append(Paragraph(f"Scene {scene_num} | Shot {shot_num}", cell_header_style))
                cell_parts.append(Spacer(1, 3))
                
                # Image
                img_path = frame.get("image_path", "")
                if img_path and os.path.exists(img_path):
                    try:
                        img = RLImage(img_path, width=img_w, height=img_h)
                        img.hAlign = "CENTER"
                        cell_parts.append(img)
                    except Exception:
                        cell_parts.append(Paragraph("[Image unavailable]", cell_desc_style))
                else:
                    cell_parts.append(Spacer(1, img_h))
                
                cell_parts.append(Spacer(1, 3))
                
                # Description
                desc = frame.get("description", "")
                if desc:
                    # Truncate long descriptions
                    if len(desc) > 120:
                        desc = desc[:117] + "..."
                    cell_parts.append(Paragraph(desc, cell_desc_style))
                
                # Technical info
                tech_parts = []
                if frame.get("shot_size"):
                    tech_parts.append(frame["shot_size"].upper())
                if frame.get("camera_angle") and frame["camera_angle"] != "eye-level":
                    tech_parts.append(frame["camera_angle"].upper())
                if frame.get("camera_movement") and frame["camera_movement"] != "static":
                    tech_parts.append(frame["camera_movement"].upper())
                if frame.get("shot_type"):
                    tech_parts.append(frame["shot_type"].upper())
                
                if tech_parts:
                    cell_parts.append(Paragraph(" | ".join(tech_parts), cell_tech_style))
                
                cells.append(cell_parts)
            
            table_data.append(cells)
            row_heights.append(cell_h)
        
        if table_data:
            t = Table(table_data, colWidths=[cell_w] * cols, rowHeights=row_heights)
            t.setStyle(TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("GRID", (0, 0), (-1, -1), 0.5, HexColor("#e0e0e0")),
                ("BACKGROUND", (0, 0), (-1, -1), HexColor("#fafafa")),
            ]))
            story.append(t)
        
        if page_start + frames_per_page < len(frames):
            story.append(PageBreak())
    
    doc.build(story)


def main():
    input_data = json.loads(sys.stdin.read())
    output_path = input_data.get("output_path", "/tmp/storyboard_export.pdf")
    
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    build_pdf(input_data, output_path)
    
    print(json.dumps({"pdf_path": output_path}))


if __name__ == "__main__":
    main()

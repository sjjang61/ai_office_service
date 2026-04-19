"""파일 형식 변환 서비스 (LibreOffice 연동)"""
import asyncio
import logging
import tempfile
from pathlib import Path

logger = logging.getLogger(__name__)


async def convert_to_pdf(input_path: Path, output_dir: Path) -> Path:
    """LibreOffice headless를 사용하여 파일을 PDF로 변환"""
    cmd = [
        "libreoffice",
        "--headless",
        "--convert-to",
        "pdf",
        "--outdir",
        str(output_dir),
        str(input_path),
    ]
    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate()
        if proc.returncode != 0:
            raise RuntimeError(f"LibreOffice conversion failed: {stderr.decode()}")
        pdf_path = output_dir / (input_path.stem + ".pdf")
        return pdf_path
    except FileNotFoundError:
        logger.error("LibreOffice not found. Please install LibreOffice.")
        raise


async def docx_to_json(docx_bytes: bytes) -> dict:
    """python-docx를 사용하여 .docx를 TipTap JSON 형태로 변환"""
    import io
    from docx import Document

    doc = Document(io.BytesIO(docx_bytes))
    content = {"type": "doc", "content": []}

    for para in doc.paragraphs:
        if not para.text.strip():
            continue
        node = {
            "type": "paragraph",
            "content": [{"type": "text", "text": para.text}],
        }
        content["content"].append(node)

    return content


async def xlsx_to_cells(xlsx_bytes: bytes) -> dict:
    """openpyxl을 사용하여 .xlsx를 셀 데이터 JSON으로 변환"""
    import io
    import openpyxl

    wb = openpyxl.load_workbook(io.BytesIO(xlsx_bytes), data_only=True)
    sheets_data = {}

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        cells = {}
        for row in ws.iter_rows():
            for cell in row:
                if cell.value is not None:
                    cells[cell.coordinate] = {"v": cell.value}
        sheets_data[sheet_name] = cells

    return sheets_data


async def pptx_to_slides(pptx_bytes: bytes) -> list:
    """python-pptx를 사용하여 .pptx를 슬라이드 JSON으로 변환"""
    import io
    from pptx import Presentation
    from pptx.util import Pt

    prs = Presentation(io.BytesIO(pptx_bytes))
    slides_data = []

    for slide in prs.slides:
        slide_data = {"objects": []}
        for shape in slide.shapes:
            obj: dict = {
                "id": shape.shape_id,
                "type": "shape",
                "x": shape.left,
                "y": shape.top,
                "w": shape.width,
                "h": shape.height,
            }
            if shape.has_text_frame:
                obj["type"] = "text"
                obj["props"] = {"text": shape.text_frame.text}
            slide_data["objects"].append(obj)
        slides_data.append(slide_data)

    return slides_data

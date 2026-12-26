Source for the PRD and AI Workflow PDFs. Edit the .html, then regenerate:
  pip install playwright && playwright install chromium
  python3 topdf.py prd.html WorkRadar_PRD.pdf   (edit the paths in topdf.py first)
Or open the .html in Chrome and use Print > Save as PDF (Letter, background graphics on).

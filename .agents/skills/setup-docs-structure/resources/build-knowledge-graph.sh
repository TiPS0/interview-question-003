#!/usr/bin/env bash
# ============================================================
# build-knowledge-graph.sh
# Regenerates docs/context-knowledge.html from docs/**/*.md
# ============================================================

set -euo pipefail

if [[ "${BASH_SOURCE[0]}" == *".agents/"* ]]; then
  DOCS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)/docs"
else
  DOCS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
fi
GRAPH_FILE="$DOCS_DIR/context-knowledge.html"

echo "🔍 Scanning:  $DOCS_DIR"
echo "📄 Output:    $GRAPH_FILE"
echo "📅 Built:     $(date '+%Y/%m/%d %H:%M')"
echo ""

# Use Python for robust YAML frontmatter parsing, markdown link extraction, and JSON escaping
if command -v python3 >/dev/null 2>&1 && python3 --version >/dev/null 2>&1; then
  PYTHON_BIN="python3"
elif command -v python >/dev/null 2>&1 && python --version >/dev/null 2>&1; then
  PYTHON_BIN="python"
elif command -v py >/dev/null 2>&1; then
  PYTHON_BIN="py -3"
else
  echo "❌ Neither python3 nor python found."
  exit 1
fi

PY_DOCS_DIR="$DOCS_DIR"
PY_GRAPH_FILE="$GRAPH_FILE"
if command -v cygpath >/dev/null 2>&1; then
  PY_DOCS_DIR=$(cygpath -w "$DOCS_DIR")
  PY_GRAPH_FILE=$(cygpath -w "$GRAPH_FILE")
fi

export PYTHONIOENCODING=utf-8

$PYTHON_BIN - "$PY_DOCS_DIR" "$PY_GRAPH_FILE" << 'PYEOF'
import sys, os, glob, re, json
from datetime import datetime

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

docs_dir = sys.argv[1]
graph_file = sys.argv[2]
today = datetime.now().strftime("%Y/%m/%d %H:%M")

# Skip these files
skip_files = {'_template.md'}

nodes = []
manifest_docs = []
slug_to_id = {}
categories_found = set()
manifest_file = os.path.join(docs_dir, "manifest.json")

# Pass 1: Discover all files and map their paths/slugs to IDs
all_md_files = glob.glob(os.path.join(docs_dir, '**', '*.md'), recursive=True)
for file_path in all_md_files:
    filename = os.path.basename(file_path)
    filename_lower = filename.lower()
    if filename in skip_files or filename_lower == 'readme.md': continue

    rel_path = os.path.relpath(file_path, docs_dir).replace('\\', '/')
    category = os.path.dirname(rel_path).split('/')[0] if os.path.dirname(rel_path) else 'docs'
    slug = os.path.splitext(filename)[0]
    rel_no_ext = os.path.splitext(rel_path)[0]
    node_id = re.sub(r'[/\\_.]+', '-', rel_no_ext).strip('-')

    slug_to_id[node_id] = node_id
    slug_to_id[rel_path] = node_id
    slug_to_id[f"./{rel_path}"] = node_id
    slug_to_id[f"docs/{rel_path}"] = node_id
    slug_to_id[rel_no_ext] = node_id
    if filename not in slug_to_id or category != 'archived':
        slug_to_id[filename] = node_id
    if slug not in slug_to_id or category != 'archived':
        slug_to_id[slug] = node_id

# Pass 2: Extract content and build nodes
for file_path in all_md_files:
    filename = os.path.basename(file_path)
    filename_lower = filename.lower()
    if filename in skip_files or filename_lower == 'readme.md': continue

    rel_path = os.path.relpath(file_path, docs_dir).replace('\\', '/')
    category = os.path.dirname(rel_path).split('/')[0] if os.path.dirname(rel_path) else 'docs'
    slug = os.path.splitext(filename)[0]
    rel_no_ext = os.path.splitext(rel_path)[0]
    node_id = re.sub(r'[/\\_.]+', '-', rel_no_ext).strip('-')
    categories_found.add(category)

    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    try:
        ctime = os.stat(file_path).st_birthtime
    except AttributeError:
        ctime = os.path.getctime(file_path)
    file_date = datetime.fromtimestamp(ctime).strftime("%Y/%m/%d %H:%M")

    # Default metadata
    meta = {
        "title": slug,
        "status": "draft",
        "date": file_date,
        "tags": [category],
        "related": []
    }

    # Extract YAML frontmatter
    fm_match = re.match(r'^---\n(.*?)\n---', content, re.DOTALL)
    body = content
    if fm_match:
        fm_text = fm_match.group(1)
        body = content[fm_match.end():].strip()
        for line in fm_text.split('\n'):
            line = line.strip()
            if not line or ':' not in line: continue
            key, val = line.split(':', 1)
            key = key.strip().lower()
            val = val.strip().strip('"\'')
            if key == 'title': meta['title'] = val
            elif key == 'status': meta['status'] = val.split('#')[0].strip()
            elif key == 'date': meta['date'] = val
            elif key in ('tags', 'keywords'):
                # Basic array parsing: [tag1, tag2]
                arr_match = re.search(r'\[(.*?)\]', val)
                if arr_match:
                    meta['tags'] = [t.strip().strip('"\'') for t in arr_match.group(1).split(',')]
            elif key in ('related', 'relatedto'):
                arr_match = re.search(r'\[(.*?)\]', val)
                if arr_match:
                    meta['related'] = [t.strip().strip('"\'') for t in arr_match.group(1).split(',')]

    # Fallback to first # Heading if title was not explicitly defined
    if meta['title'] == slug:
        h1_match = re.search(r'^#\s+(.+)$', body, re.MULTILINE)
        if h1_match:
            clean_title = re.sub(r'[*_`]', '', h1_match.group(1)).strip()
            if clean_title:
                meta['title'] = clean_title

    # Extract concise summary (blockquote > or first markdown paragraph)
    summary = ""
    bq_match = re.search(r'^>\s*(.+)$', body, re.MULTILINE)
    if bq_match:
        summary = bq_match.group(1).strip()
    else:
        paras = [p.strip() for p in body.split('\n\n') if p.strip() and not p.strip().startswith('#') and not p.strip().startswith('---')]
        if paras:
            summary = paras[0].replace('\n', ' ')
    if len(summary) > 240:
        summary = summary[:237] + "..."

    # Extract markdown links: [Label](./path/to/file.md) or [Label](file.md)
    links = re.findall(r'\[.*?\]\((.*?\.md)\)', body)

    # Resolve relations to valid node IDs
    related_ids = set()
    for rel in meta['related'] + links:
        rel_clean = rel.replace('../', '').replace('./', '').replace('.md', '')
        # Try to find matching slug
        target_id = slug_to_id.get(rel_clean) or slug_to_id.get(os.path.basename(rel))
        if target_id and target_id != node_id:
            related_ids.add(target_id)

    print(f"  ↳ [{category}] {filename} ({len(related_ids)} links)")

    resolved_related = sorted(list(related_ids))

    manifest_docs.append({
        "id": node_id,
        "title": meta['title'],
        "filename": filename,
        "path": f"docs/{rel_path}",
        "relPath": rel_path,
        "category": category,
        "status": meta['status'],
        "date": meta['date'],
        "tags": meta['tags'],
        "summary": summary,
        "related": resolved_related
    })

    nodes.append({
        "@type": "TechArticle",
        "@id": node_id,
        "name": filename,
        "category": category,
        "relPath": rel_path,
        "datePublished": file_date,
        "keywords": meta['tags'],
        "status": meta['status'],
        "url": f"docs/{rel_path}",
        "relatedTo": list(set(list(related_ids) + [f"folder-{category}"])),
        # Include full markdown body for the UI Viewer
        "content": body
    })

for cat in categories_found:
    nodes.append({
        "@type": "TechArticle",
        "@id": f"folder-{cat}",
        "name": f"{cat}/",
        "category": cat,
        "datePublished": today,
        "keywords": ["folder"],
        "status": "active",
        "url": f"docs/{cat}/",
        "relatedTo": ["root"],
        "content": f"# Folder: {cat}\n\nThis is a category folder node. Markdown files in this folder are attached here."
    })


def get_tree(path, prefix=""):
    try:
        entries = sorted(os.listdir(path))
    except:
        return []
    entries = [e for e in entries if not e.startswith('.') and e not in ('context-knowledge.html', 'manifest.json', 'build-knowledge-graph.sh')]
    lines = []
    for i, entry in enumerate(entries):
        is_last = i == len(entries) - 1
        connector = "└── " if is_last else "├── "
        full_path = os.path.join(path, entry)
        display_name = entry + "/" if os.path.isdir(full_path) else entry
        lines.append(prefix + connector + display_name)
        if os.path.isdir(full_path):
            extension = "    " if is_last else "│   "
            lines.extend(get_tree(full_path, prefix + extension))
    return lines

tree_out = "docs/\n" + "\n".join(get_tree(docs_dir))
project_name = os.path.basename(os.path.dirname(docs_dir))
categories_list = ", ".join(sorted(categories_found))
doc_count = len([n for n in nodes if not n["@id"].startswith("folder-") and n["@id"] != "root"])

# BUG FIX: Use plain Python newlines — json.dumps will serialize correctly.
# Do NOT use \\n escape sequences here; they produce literal backslash-n in the JSON string.
root_content = (
    "# Context Knowledge\n\n"
    "This is the central node of the knowledge graph. "
    "Documents that do not link to any other documents are anchored here to prevent them from floating away.\n\n"
    f"**Project:** {project_name}  \n"
    f"**Total documents:** {doc_count}  \n"
    f"**Categories:** {categories_list}  \n"
    f"**Last built:** {today}\n\n"
    "## How to Update\n\n"
    "After adding new docs in `docs/`, run:\n\n"
    "```bash\n"
    "bash .agents/skills/setup-docs-structure/resources/build-knowledge-graph.sh\n"
    "```\n\n"
    "## File Structure\n\n"
    "```text\n"
    f"{tree_out}\n"
    "```\n\n"
    "_Tip: Add `[label](other-file.md)` links in your markdown files to build connections between nodes!_"
)

nodes.append({
    "@type": "TechArticle",
    "@id": "root",
    "name": "Context Knowledge",
    "category": "system",
    "datePublished": today,
    "keywords": ["system"],
    "status": "active",
    "url": "System/Context Knowledge",
    "relatedTo": [],
    "content": root_content
})

print(f"\n📦 Found {len(nodes)} document node(s).")

json_ld = {
    "@context": "https://schema.org/",
    "graph_meta": {
        "project": project_name,
        "generated_by": "docs/scripts/build-knowledge-graph.sh",
        "last_built": today,
        "total_nodes": len(nodes)
    },
    "@graph": nodes
}

json_str = json.dumps(json_ld, indent=2).replace("</script>", "<\\/script>")

try:
    with open(graph_file, "r", encoding='utf-8') as f:
        html_content = f.read()
except FileNotFoundError:
    print(f"❌ {graph_file} not found. Did you run the scaffold skill?")
    sys.exit(1)

new_block = "<!-- BEGIN_JSON_LD -->\n<script type=\"application/ld+json\" id=\"kg-data\">\n" + json_str + "\n</script>\n<!-- END_JSON_LD -->"

begin_marker = "<!-- BEGIN_JSON_LD -->"
end_marker = "<!-- END_JSON_LD -->"

if begin_marker in html_content and end_marker in html_content:
    parts = html_content.split(begin_marker, 1)
    pre = parts[0]
    post = parts[1].rsplit(end_marker, 1)[1]
    updated = pre + new_block + post
else:
    # If markers don't exist, just append to the body
    updated = html_content.replace("</body>", new_block + "\n</body>")


updated = updated.replace("{{PROJECT_NAME}}", project_name)

with open(graph_file, "w", encoding='utf-8') as f:
    f.write(updated)

print("✅ context-knowledge.html updated successfully.")

# Update manifest.json
manifest_data = {
    "project": project_name,
    "last_built": today,
    "total_documents": len(manifest_docs),
    "documents": sorted(manifest_docs, key=lambda d: (d["category"], d["id"]))
}

with open(manifest_file, "w", encoding='utf-8') as f:
    json.dump(manifest_data, f, indent=2, ensure_ascii=False)
    f.write("\n")

print(f"📋 manifest.json updated successfully ({len(manifest_docs)} documents).")
PYEOF

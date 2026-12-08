#!/usr/bin/env python3
# ============================================================
# build-knowledge-graph.py
# Regenerates docs/context-knowledge.html from docs/**/*.md and docs/**/*.pdf
# Cross-platform (Windows / macOS / Linux)
# Can run from .agents/.../resources/ or directly
# ============================================================

import sys, os, glob, re, json
from datetime import datetime

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

script_dir = os.path.dirname(os.path.abspath(__file__))

# Determine docs_dir: check arguments, or walk up to find docs directory
if len(sys.argv) > 1 and os.path.isdir(sys.argv[1]):
    docs_dir = os.path.abspath(sys.argv[1])
else:
    cur = script_dir
    docs_dir = None
    while cur and os.path.dirname(cur) != cur:
        candidate = os.path.join(cur, "docs")
        if os.path.isdir(candidate):
            docs_dir = candidate
            break
        cur = os.path.dirname(cur)
    if not docs_dir:
        docs_dir = os.path.abspath(os.path.join(script_dir, ".."))

graph_file = os.path.join(docs_dir, "context-knowledge.html")
manifest_file = os.path.join(docs_dir, "manifest.json")
today = datetime.now().strftime("%Y/%m/%d %H:%M")

print(f"🔍 Scanning:  {docs_dir}")
print(f"📄 Graph:     {graph_file}")
print(f"📋 Manifest:  {manifest_file}")
print(f"📅 Built:     {today}\n")

# Skip these files
skip_files = {'_template.md'}

nodes = []
manifest_docs = []
slug_to_id = {}
categories_found = set()

# Pass 1: Discover all files and map their paths/slugs to IDs
all_doc_files = []
for ext in ('*.md', '*.pdf'):
    all_doc_files.extend(glob.glob(os.path.join(docs_dir, '**', ext), recursive=True))
all_doc_files.sort()

for file_path in all_doc_files:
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
    slug_to_id[f"assets/{filename}"] = node_id
    slug_to_id[f"../assets/{filename}"] = node_id
    if filename not in slug_to_id or category != 'archived':
        slug_to_id[filename] = node_id
    if slug not in slug_to_id or category != 'archived':
        slug_to_id[slug] = node_id

# Pass 2: Extract content and build nodes
for file_path in all_doc_files:
    filename = os.path.basename(file_path)
    filename_lower = filename.lower()
    if filename in skip_files or filename_lower == 'readme.md': continue

    rel_path = os.path.relpath(file_path, docs_dir).replace('\\', '/')
    category = os.path.dirname(rel_path).split('/')[0] if os.path.dirname(rel_path) else 'docs'
    slug = os.path.splitext(filename)[0]
    rel_no_ext = os.path.splitext(rel_path)[0]
    node_id = re.sub(r'[/\\_.]+', '-', rel_no_ext).strip('-')
    categories_found.add(category)

    try:
        ctime = os.stat(file_path).st_birthtime
    except AttributeError:
        ctime = os.path.getctime(file_path)
    file_date = datetime.fromtimestamp(ctime).strftime("%Y/%m/%d %H:%M")

    is_pdf = filename_lower.endswith('.pdf')
    if is_pdf:
        print(f"  ↳ [{category}] {filename} (PDF document)")
        nodes.append({
            "@type": "DigitalDocument",
            "@id": node_id,
            "name": filename,
            "category": category,
            "relPath": rel_path,
            "fileType": "pdf",
            "datePublished": file_date,
            "keywords": [category, "pdf", "document"],
            "status": "active",
            "url": f"docs/{rel_path}",
            "relatedTo": [f"folder-{category}"],
            "content": f"# {filename}\n\n[Open {filename}]({rel_path})"
        })
        manifest_docs.append({
            "id": node_id,
            "title": filename,
            "filename": filename,
            "path": f"docs/{rel_path}",
            "relPath": rel_path,
            "category": category,
            "status": "active",
            "date": file_date,
            "tags": [category, "pdf", "document"],
            "summary": f"PDF document: {filename}",
            "related": []
        })
        continue

    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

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

    # Extract markdown links: [Label](./path/to/file.md) or [Label](file.pdf)
    links = re.findall(r'\[.*?\]\((.*?\.(?:md|pdf))\)', body, re.IGNORECASE)

    # Resolve relations to valid node IDs
    related_ids = set()
    for rel in meta['related'] + links:
        rel_clean = rel.replace('../', '').replace('./', '')
        rel_no_ext = os.path.splitext(rel_clean)[0]
        target_id = (slug_to_id.get(rel_clean) or 
                     slug_to_id.get(rel_no_ext) or 
                     slug_to_id.get(os.path.basename(rel_clean)) or 
                     slug_to_id.get(os.path.splitext(os.path.basename(rel_clean))[0]))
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
        "content": f"# Folder: {cat}\n\nThis is a category folder node. Markdown and document files in this folder are attached here."
    })

def get_tree(path, prefix=""):
    try:
        entries = sorted(os.listdir(path))
    except:
        return []
    entries = [e for e in entries if not e.startswith('.') and e not in ('context-knowledge.html', 'manifest.json', 'build-knowledge-graph.sh', 'build-knowledge-graph.py')]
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
    "python .agents/skills/setup-docs-structure/resources/build-knowledge-graph.py\n"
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
        "generated_by": ".agents/skills/setup-docs-structure/resources/build-knowledge-graph.py",
        "last_built": today,
        "total_nodes": len(nodes)
    },
    "@graph": nodes
}

json_str = json.dumps(json_ld, indent=2).replace("</script>", "<\\/script>")

# Read template file to generate fresh context-knowledge.html
template_candidates = [
    os.path.join(script_dir, "context-knowledge.template.html"),
    os.path.join(docs_dir, "..", ".agents", "skills", "setup-docs-structure", "resources", "context-knowledge.template.html"),
    graph_file
]
template_file = None
for tc in template_candidates:
    if os.path.exists(tc):
        template_file = tc
        break

if not template_file:
    print("❌ Template context-knowledge.template.html not found.")
    sys.exit(1)

with open(template_file, "r", encoding='utf-8') as f:
    html_content = f.read()

new_block = "<!-- BEGIN_JSON_LD -->\n<script type=\"application/ld+json\" id=\"kg-data\">\n" + json_str + "\n</script>\n<!-- END_JSON_LD -->"

begin_marker = "<!-- BEGIN_JSON_LD -->"
end_marker = "<!-- END_JSON_LD -->"

if begin_marker in html_content and end_marker in html_content:
    parts = html_content.split(begin_marker, 1)
    pre = parts[0]
    post = parts[1].rsplit(end_marker, 1)[1]
    updated = pre + new_block + post
else:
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

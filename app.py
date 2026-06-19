import os
import re
import html
import time
import logging
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Feed URL
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION = 300  # 5 minutes

def strip_html(html_str):
    if not html_str:
        return ""
    # Replace block level tags with spaces to avoid run-on sentences
    text = html_str.replace('<br>', ' ').replace('</p>', ' ').replace('</h3>', ' ').replace('</li>', ' ')
    # Strip all HTML tags
    clean = re.sub(r'<.*?>', ' ', text)
    # Decode HTML entities (e.g., &amp; to &)
    decoded = html.unescape(clean)
    # Normalize multiple whitespace characters
    normalized = re.sub(r'\s+', ' ', decoded)
    return normalized.strip()

def parse_release_content(content_html):
    """
    Parses the CDATA HTML content from the feed.
    Each release entry can contain multiple update blocks, e.g.:
    <h3>Feature</h3>
    <p>Details...</p>
    <h3>Announcement</h3>
    <p>Details...</p>
    """
    if not content_html:
        return []
    
    # Use regex to split content into sections starting with <h3>
    # We want to match: <h3>(header)</h3>(body)
    # We use a lookahead (?=<h3>|$) to capture the body until the next <h3> or end of string.
    pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL)
    matches = pattern.findall(content_html)
    
    items = []
    for match in matches:
        item_type = match[0].strip()
        item_content = match[1].strip()
        
        # Extract a clean plain text summary
        plain_text = strip_html(item_content)
        
        items.append({
            "type": item_type,
            "content": item_content,
            "plain_text": plain_text
        })
        
    # Fallback: if no <h3> tags are found, treat the whole content as one "Update"
    if not items:
        plain_text = strip_html(content_html)
        items.append({
            "type": "Update",
            "content": content_html,
            "plain_text": plain_text
        })
        
    return items

def fetch_and_parse_feed(force_refresh=False):
    now = time.time()
    if not force_refresh and cache["data"] and (now - cache["last_fetched"] < CACHE_DURATION):
        logger.info("Returning cached release notes.")
        return cache["data"]

    logger.info(f"Fetching release notes from {FEED_URL}...")
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        releases = []
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns)
            date_str = title.text.strip() if title is not None else "Unknown Date"
            
            updated = entry.find('atom:updated', ns)
            updated_str = updated.text.strip() if updated is not None else ""
            
            link_elem = entry.find('atom:link[@rel="alternate"]', ns)
            if link_elem is None:
                link_elem = entry.find('atom:link', ns)
            link = link_elem.attrib.get('href', '').strip() if link_elem is not None else ''
            
            content_elem = entry.find('atom:content', ns)
            content_html = content_elem.text if content_elem is not None else ''
            
            items = parse_release_content(content_html)
            
            releases.append({
                "date": date_str,
                "updated": updated_str,
                "link": link,
                "items": items
            })
            
        cache["data"] = releases
        cache["last_fetched"] = now
        return releases
        
    except Exception as e:
        logger.error(f"Error fetching/parsing feed: {str(e)}")
        # Fallback to cache if available
        if cache["data"]:
            logger.info("Error fetching feed, falling back to cache.")
            return cache["data"]
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def api_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        releases = fetch_and_parse_feed(force_refresh=force_refresh)
        return jsonify({
            "status": "success",
            "count": len(releases),
            "last_fetched": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache["last_fetched"])),
            "releases": releases
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": f"Failed to retrieve release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    # Bind to 127.0.0.1 (localhost)
    app.run(host='127.0.0.1', port=5000, debug=True)

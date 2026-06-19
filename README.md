# BigQuery Release Pulse 📡

A premium, modern web application built using **Python Flask** and vanilla **HTML, CSS, and JavaScript** that fetches, parses, and formats the official **Google BigQuery Release Notes RSS Feed**. It provides powerful filtering, search, and instant social sharing on X (formerly Twitter).

---

## Key Features

- **Real-Time Feed Integration**: Fetches and parses the live Atom feed from Google Cloud.
- **Sleek Aesthetic Design**: Highly styled UI featuring glassmorphism, responsive grid layout, custom glows, and a responsive theme switcher (Dark/Light mode).
- **Interactive Search & Filter**:
  - Search by any keyword (e.g., "Gemini", "external tables", specific dates).
  - Filter updates instantly using category pills (`Features`, `Announcements`, `Deprecated`, `Fixed`, `Notes`).
- **Dynamic Action Tools**:
  - **Tweet-to-X Sharing**: One-click sharing that crafts a beautiful, auto-formatted summary within the 280-character limit and appends official links.
  - **Copy Summary / Direct Link**: Instant clipboard copies with interactive toast notification alerts.
- **Efficient Caching Backend**: Backend incorporates an in-memory XML feed cache (expires in 5 minutes) to protect Google's endpoint and guarantee sub-millisecond load times.
- **Manual Forced Refresh**: Bypasses the cache on request, accompanied by a dynamic loading spinner animation.

---

## Repository Structure

```tree
bq-release-notes/
├── app.py                  # Main Flask application & RSS Parser
├── requirements.txt        # Python package dependencies
├── templates/
│   └── index.html          # Web interface dashboard (HTML5)
└── static/
    ├── css/
    │   └── styles.css      # Custom styling sheets & design system tokens
    └── js/
        └── app.js          # Client-side reactivity, search, sharing & theme scripts
```

---

## Getting Started

### Prerequisites

- **Python 3.10+**
- **pip**

### Installation

1. Clone or navigate to the project directory:
   ```bash
   cd bq-release-notes
   ```

2. Create a virtual environment and activate it:
   - **Windows (PowerShell)**:
     ```powershell
     python -m venv venv
     .\venv\Scripts\Activate.ps1
     ```
   - **Linux / macOS**:
     ```bash
     python -m venv venv
     source venv/bin/activate
     ```

3. Install the required dependencies:
   ```bash
   pip install -r requirements.txt
   ```

### Running the Application

1. Start the Flask server:
   ```bash
   python app.py
   ```

2. Open your web browser and navigate to:
   ```
   http://127.0.0.1:5000/
   ```

3. Enjoy exploring, filtering, and Tweeting about the latest BigQuery updates!

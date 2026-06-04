# Myanmar Handwritten Syllable Collector & Recognizer

An end-to-end system for **collecting**, **visualizing**, and **recognizing** handwritten
Myanmar syllables. It covers the full pipeline: capturing pen strokes from contributors,
turning those strokes into images, and training deep-learning models (CNN and a CNN-LSTM
hybrid) to classify the syllables.

The data-collection tools were originally developed by Ye Kyaw Thu (LU Lab, Myanmar) to
build handwritten datasets for Myanmar-script OCR and handwriting-recognition research.

## Pipeline at a Glance

```
 Collect strokes          Convert to images          Train & evaluate models
┌────────────────┐       ┌──────────────────┐       ┌────────────────────────┐
│ hw_collector.py│       │ convert2image.py │       │ Models & Report/       │
│ server.py      │  ───▶ │ (single/stroke/  │  ───▶ │ hw-cnn&cnn-lstm.ipynb   │
│ (web + desktop)│       │  time modes)     │       │ (CNN, CNN-LSTM)        │
└────────────────┘       └──────────────────┘       └────────────────────────┘
        │                                                       │
   dataset/<user>/*.txt                                   report.docx
```

## Features

- **Dual collection interfaces** – desktop GUI (PyQt5) and a mobile-friendly web app (Flask).
- **Multi-user support** – per-user folders, profiles, and progress tracking.
- **Stroke data capture** – records every stroke as timestamped `(x, y, t)` coordinates.
- **Three visualization modes** – render strokes as `single` (black), `stroke` (random per-stroke
  color), or `time` (temporal blue→red gradient) images.
- **Dataset browser** – desktop app for reviewing and managing collected samples.
- **Recognition models** – a Jupyter notebook training a CNN on rendered images and a CNN-LSTM
  hybrid that combines image features with raw stroke sequences, plus an ensemble search.

## Requirements

- Python 3.7+
- Dependencies in `requirements.txt`: `Pillow`, `flask`, `flask-cors`, `PyQt5`
- For the models notebook: PyTorch, NumPy, matplotlib, scikit-learn (install separately)

## Installation

```bash
make setup            # creates a venv and installs requirements.txt
# or manually:
pip install -r requirements.txt
```

## Usage

The `Makefile` wraps the common commands (default `PORT=5005`, `SYL=syl.txt`).

### Web collection server

```bash
make web              # python server.py --file syl.txt --port 5005
```

Open `http://localhost:5005` on any device on the network.

### Desktop collection app

```bash
make desktop          # python hw_collector.py --file syl.txt
```

| Key | Action |
| --- | --- |
| Mouse | Draw on the canvas |
| `A` / `D` | Previous / next syllable |
| `S` | Save sample |
| `W` | Clear canvas |
| `Z` | Undo last stroke |

### Dataset browser

```bash
make browse           # python dataset_browser.py --dataset dataset --textfile syl.txt
```

### Convert strokes to images

```bash
make convert          # generates single/, stroke/, and time/ image sets
# or a single mode:
python convert2image.py --dataset dataset --output single --color_mode single
```

Color modes: `single` (black), `stroke` (random colors), `time` (temporal gradient).
Use `make clean` to delete the generated `single/`, `stroke/`, and `time/` folders.

### Train & evaluate models

Open the notebook in `Models & Report/`:

```bash
jupyter notebook "Models & Report/hw-cnn&cnn-lstm.ipynb"
```

It loads the stroke `.txt` files, renders them to 96×96 images, filters rare classes,
handles class imbalance with class weights and augmentation, then trains:

1. **CNN** – classifies the rendered syllable images.
2. **CNN-LSTM hybrid** – combines CNN image features with the raw stroke point sequence.

It finishes with a per-class F1 report, a hardest-class visualization, and an ensemble
search comparing both models. `report.docx` writes up the methodology and results.

## Project Structure

```
├── hw_collector.py          # Desktop collection GUI (PyQt5)
├── server.py                # Flask web server + REST API
├── dataset_browser.py       # Dataset exploration GUI
├── convert2image.py         # Batch stroke→image conversion
├── index.html               # Web app markup
├── static/
│   ├── script.js            # Web app logic
│   └── style.css            # Web app styles
├── Makefile                 # setup / desktop / web / browse / convert / clean
├── requirements.txt         # Python dependencies
├── syl.txt                  # Myanmar syllable list (one per line)
├── dataset/                 # Collected samples (per user)
├── single/ stroke/ time/    # Generated image sets (per color mode)
└── Models & Report/
    ├── hw-cnn&cnn-lstm.ipynb # CNN + CNN-LSTM training notebook
    └── report.docx          # Written report
```

## Data Format

### Stroke files (`dataset/<user>/<line>-<sample>.txt`)

Filenames are `<1-based-line>-<sample>.txt` (e.g. `42-3.txt` is sample 3 of syllable line 42).

```
STROKE 1
x1 y1 t1
x2 y2 t2

STROKE 2
x3 y3 t3
...
```

### User layout

```
dataset/
└── user1/
    ├── user_info.json   # name, age, sex, education
    ├── 1-1.txt
    ├── 1-2.txt
    └── ...
```

## Web API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/lines` | Get the syllable list |
| `GET` | `/api/users` | List users and progress |
| `POST` | `/api/users` | Create a new user |
| `POST` | `/api/save` | Save a handwriting sample |
| `GET` | `/api/progress/<user>` | Legacy progress count |
| `GET` | `/api/line_counts/<user>` | Per-line sample counts |
| `POST` | `/api/gallery/<user>/<mode>` | List gallery items (renders images on demand) |
| `GET` | `/api/gallery/image/<mode>/<user>/<file>` | Serve a rendered image |
| `DELETE` | `/api/delete/<user>/<file>` | Delete a sample and its images |

### Save request body

```json
{
  "user": "username",
  "index": 0,
  "strokes": [
    [{"x": 100, "y": 150, "t": 1640995200.123}],
    [{"x": 120, "y": 160, "t": 1640995200.234}]
  ]
}
```

### Server options

- `--file` — syllable list file (required)
- `--port` — server port (default `5000`; the Makefile uses `5005`)
- `--host` — bind address (default `0.0.0.0`)

## Citation

If you use this dataset or code in your research, please cite:

```
Ye Kyaw Thu. Myanmar Syllable Handwritten Collector.
LU Lab, Myanmar. 2026.
```

## License & Support

Developed for research purposes. For licensing questions, please contact the original
author (Ye Kyaw Thu, LU Lab, Myanmar).

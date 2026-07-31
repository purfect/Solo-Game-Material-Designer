// State Management
const state = {
    currentProject: null,
    documents: {},
    pages: {},
    layers: {},
    elements: {},
    selection: [],
    zoom: 100,
    history: { past: [], present: null, future: [] },
    isDark: localStorage.getItem('theme') === 'dark' || window.matchMedia('(prefers-color-scheme: dark)').matches,
    currentTool: 'select',
    isDragging: false,
    dragStart: { x: 0, y: 0 },
    dragCurrent: { x: 0, y: 0 },
    clipboard: null,
    isMoving: false,        // Verschiebt ein selektiertes Element
    moveElementId: null,    // ID des verschobenen Elements
    moveOrigin: { x: 0, y: 0 }, // Startposition des Elements (mm)
};

const CARD_FORMATS = {
    poker: { name: 'Poker', width: 88.9, height: 63.5 },
    tarot: { name: 'Tarot', width: 70, height: 120 },
    euro: { name: 'Euro', width: 59, height: 92 },
    square: { name: 'Quadrat', width: 80, height: 80 },
};

function mmToPixel(mm) {
    return (mm / 25.4) * 96;
}

function pixelToMm(px) {
    return (px * 25.4) / 96;
}

// Projekt-Management
function newProject() {
    const name = prompt('Projekt-Name:', 'Neues Projekt');
    if (!name) return;

    const projectId = generateId();
    state.currentProject = {
        id: projectId,
        name: name,
        documents: [],
        created: Date.now(),
    };

    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('projectName').textContent = name;
    updateUI();
}

function createNewDocument() {
    if (!state.currentProject) return;

    const docId = generateId();
    const pageId = generateId();
    const layerId = generateId();

    state.documents[docId] = {
        id: docId,
        name: 'Neues Dokument',
        type: 'card',
        pages: [pageId],
    };

    state.pages[pageId] = {
        id: pageId,
        name: 'Seite 1',
        width: 88.9,
        height: 63.5,
        layers: [layerId],
        backgroundColor: '#FFFFFF',
    };

    state.layers[layerId] = {
        id: layerId,
        name: 'Ebene 1',
        elements: [],
    };

    state.currentProject.documents.push(docId);

    renderCanvas(pageId);
    updateUI();
}

function renderCanvas(pageId) {
    const page = state.pages[pageId];
    if (!page) return;

    const canvas = document.getElementById('canvas');
    const canvasContainer = document.getElementById('canvasContainer');
    const scale = state.zoom / 100;
    const width = mmToPixel(page.width) * scale;
    const height = mmToPixel(page.height) * scale;

    canvas.setAttribute('width', width);
    canvas.setAttribute('height', height);
    canvas.setAttribute('viewBox', `0 0 ${mmToPixel(page.width)} ${mmToPixel(page.height)}`);

    // Clear canvas
    canvas.innerHTML = '';

    // Hintergrund
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', '100%');
    bg.setAttribute('height', '100%');
    bg.setAttribute('fill', page.backgroundColor);
    canvas.appendChild(bg);

    // Elemente rendern
    page.layers.forEach(layerId => {
        const layer = state.layers[layerId];
        if (!layer) return;

        layer.elements.forEach(eleId => {
            const ele = state.elements[eleId];
            if (!ele) return;

            const onMouseDown = (e) => {
                e.stopPropagation();
                selectElement(eleId);
                if (state.currentTool === 'select') {
                    // Verschieben starten
                    const coords = screenToSVGCoordinates(e);
                    state.isMoving = true;
                    state.moveElementId = eleId;
                    state.dragStart = coords;
                    state.moveOrigin = { x: ele.x, y: ele.y };
                    e.preventDefault();
                }
            };

            if (ele.type === 'text') {
                const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                text.setAttribute('x', mmToPixel(ele.x));
                text.setAttribute('y', mmToPixel(ele.y) + (ele.fontSize || 16));
                text.setAttribute('font-size', ele.fontSize || 16);
                text.setAttribute('fill', ele.color || '#000000');
                text.setAttribute('font-family', ele.fontFamily || 'Arial, sans-serif');
                text.setAttribute('cursor', state.currentTool === 'select' ? 'move' : 'pointer');
                text.setAttribute('data-eleid', eleId);
                text.textContent = ele.content || 'Text';
                text.addEventListener('mousedown', onMouseDown);
                canvas.appendChild(text);

                // Breite/Höhe anhand tatsächlicher Text-Bounds setzen
                requestAnimationFrame(() => {
                    const bbox = text.getBBox();
                    if (bbox.width > 0) {
                        ele.width = pixelToMm(bbox.width);
                        ele.height = pixelToMm(bbox.height || (ele.fontSize || 16));
                    }
                });
            } else if (ele.type === 'rectangle') {
                const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
                rect.setAttribute('x', mmToPixel(ele.x));
                rect.setAttribute('y', mmToPixel(ele.y));
                rect.setAttribute('width', mmToPixel(ele.width));
                rect.setAttribute('height', mmToPixel(ele.height));
                rect.setAttribute('fill', ele.color || '#FFFFFF');
                rect.setAttribute('stroke', ele.stroke || '#000000');
                rect.setAttribute('stroke-width', 1);
                rect.setAttribute('cursor', state.currentTool === 'select' ? 'move' : 'pointer');
                rect.addEventListener('mousedown', onMouseDown);
                canvas.appendChild(rect);
            } else if (ele.type === 'circle') {
                const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                circle.setAttribute('cx', mmToPixel(ele.x + ele.width / 2));
                circle.setAttribute('cy', mmToPixel(ele.y + ele.height / 2));
                circle.setAttribute('r', mmToPixel(ele.width / 2));
                circle.setAttribute('fill', ele.color || '#FFFFFF');
                circle.setAttribute('stroke', ele.stroke || '#000000');
                circle.setAttribute('stroke-width', 1);
                circle.setAttribute('cursor', state.currentTool === 'select' ? 'move' : 'pointer');
                circle.addEventListener('mousedown', onMouseDown);
                canvas.appendChild(circle);
            } else if (ele.type === 'line') {
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.setAttribute('x1', mmToPixel(ele.x));
                line.setAttribute('y1', mmToPixel(ele.y));
                line.setAttribute('x2', mmToPixel(ele.x + ele.width));
                line.setAttribute('y2', mmToPixel(ele.y + ele.height));
                line.setAttribute('stroke', ele.stroke || '#000000');
                line.setAttribute('stroke-width', 2);
                line.setAttribute('cursor', state.currentTool === 'select' ? 'move' : 'pointer');
                line.addEventListener('mousedown', onMouseDown);
                canvas.appendChild(line);
            } else if (ele.type === 'triangle') {
                const triangle = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
                const x = mmToPixel(ele.x);
                const y = mmToPixel(ele.y);
                const w = mmToPixel(ele.width);
                const h = mmToPixel(ele.height);
                triangle.setAttribute('points', `${x + w/2},${y} ${x + w},${y + h} ${x},${y + h}`);
                triangle.setAttribute('fill', ele.color || '#FFFFFF');
                triangle.setAttribute('stroke', ele.stroke || '#000000');
                triangle.setAttribute('stroke-width', 1);
                triangle.setAttribute('cursor', state.currentTool === 'select' ? 'move' : 'pointer');
                triangle.addEventListener('mousedown', onMouseDown);
                canvas.appendChild(triangle);
            }

            // Selection-Box
            if (state.selection.includes(eleId)) {
                const box = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
                box.setAttribute('x', mmToPixel(ele.x) - 2);
                box.setAttribute('y', mmToPixel(ele.y) - 2);
                box.setAttribute('width', mmToPixel(ele.width || 20) + 4);
                box.setAttribute('height', mmToPixel(ele.height || 20) + 4);
                box.setAttribute('fill', 'none');
                box.setAttribute('stroke', '#3B82F6');
                box.setAttribute('stroke-width', 1);
                box.setAttribute('stroke-dasharray', '4,4');
                box.setAttribute('pointer-events', 'none');
                canvas.appendChild(box);
            }
        });
    });
}

function selectElement(eleId) {
    state.selection = [eleId];
    const currentPage = getCurrentPage();
    if (currentPage) renderCanvas(currentPage.id);
    updateUI();
}

function editSelectedText() {
    const eleId = state.selection[0];
    if (eleId && state.elements[eleId]?.type === 'text') {
        openTextEditor(eleId);
    }
}

function updateTextProp(prop, value) {
    const eleId = state.selection[0];
    const el = state.elements[eleId];
    if (!el || el.type !== 'text') return;
    el[prop] = value;
    // Bounds nach Schriftgrößenänderung neu messen
    const page = getCurrentPage();
    if (page) renderCanvas(page.id);
}

function openTextEditor(eleId) {
    const el = state.elements[eleId];
    if (!el || el.type !== 'text') return;

    const svgCanvas = document.getElementById('canvas');
    const canvasContainer = document.getElementById('canvasContainer');

    // Bestehenden Editor entfernen
    const existing = document.getElementById('textEditorInput');
    if (existing) existing.remove();

    // SVG-Koordinaten → Bildschirm-Koordinaten
    const screenCTM = svgCanvas.getScreenCTM();
    const pt = svgCanvas.createSVGPoint();
    pt.x = mmToPixel(el.x);
    pt.y = mmToPixel(el.y);
    const screenPt = pt.matrixTransform(screenCTM);

    const fontSize = el.fontSize || 16;
    const fontFamily = el.fontFamily || 'Arial, sans-serif';
    const scale = screenCTM.a;

    const input = document.createElement('input');
    input.id = 'textEditorInput';
    input.type = 'text';
    input.value = el.content || '';
    input.style.cssText = `
        position: fixed;
        left: ${screenPt.x}px;
        top: ${screenPt.y}px;
        font-size: ${fontSize * scale}px;
        font-family: ${fontFamily};
        color: ${el.color || '#000000'};
        border: 2px solid #3B82F6;
        border-radius: 2px;
        padding: 0 2px;
        background: rgba(255,255,255,0.95);
        outline: none;
        min-width: 40px;
        width: 40px;
        z-index: 9999;
        box-sizing: content-box;
        line-height: 1.2;
    `;

    // Breite dynamisch an Inhalt anpassen (unsichtbarer Hilfs-Span)
    const sizer = document.createElement('span');
    sizer.style.cssText = `
        position: fixed; visibility: hidden; white-space: pre;
        font-size: ${fontSize * scale}px; font-family: ${fontFamily}; padding: 0 4px;
    `;
    document.body.appendChild(sizer);

    const resize = () => {
        sizer.textContent = input.value || ' ';
        input.style.width = sizer.offsetWidth + 'px';
    };

    input.addEventListener('input', resize);
    resize();

    const commit = () => {
        const newText = input.value.trim();
        if (newText !== '') {
            el.content = newText;
            const tempText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            tempText.setAttribute('font-size', fontSize);
            tempText.setAttribute('font-family', fontFamily);
            tempText.textContent = newText;
            svgCanvas.appendChild(tempText);
            const bbox = tempText.getBBox();
            svgCanvas.removeChild(tempText);
            if (bbox.width > 0) {
                el.width = pixelToMm(bbox.width);
                el.height = pixelToMm(bbox.height || fontSize);
            }
        }
        input.remove();
        sizer.remove();
        document.removeEventListener('mousedown', outsideClickHandler);
        const page = getCurrentPage();
        if (page) renderCanvas(page.id);
    };

    // Außerhalb-Klick schließt den Editor
    const outsideClickHandler = (e) => {
        if (e.target !== input) commit();
    };
    // Verzögert anhängen, damit der mouseup des dblclick nicht sofort schließt
    setTimeout(() => document.addEventListener('mousedown', outsideClickHandler), 200);

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
            e.preventDefault();
            commit();
        }
        e.stopPropagation();
    });
    input.addEventListener('mousedown', (e) => e.stopPropagation());

    document.body.appendChild(input);
    input.focus();
    input.select();
}

function getCurrentPage() {
    const docId = state.currentProject?.documents[0];
    if (!docId) return null;
    const doc = state.documents[docId];
    if (!doc) return null;
    return state.pages[doc.pages[0]];
}

// UI Updates
function updateUI() {
    // Tools Toolbar
    const toolbar = document.getElementById('toolsToolbar');
    if (state.currentProject) {
        toolbar.classList.remove('hidden');
    } else {
        toolbar.classList.add('hidden');
    }

    // Documents
    const docList = document.getElementById('documentList');
    docList.innerHTML = '';
    if (state.currentProject) {
        state.currentProject.documents.forEach(docId => {
            const doc = state.documents[docId];
            if (!doc) return;
            const btn = document.createElement('button');
            btn.className = 'w-full text-left px-3 py-2 rounded text-sm bg-white dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600';
            btn.textContent = doc.name;
            btn.onclick = () => {
                if (doc.pages[0]) renderCanvas(doc.pages[0]);
            };
            docList.appendChild(btn);
        });
        document.getElementById('docCount').textContent = `${state.currentProject.documents.length} ${state.currentProject.documents.length === 1 ? 'Dokument' : 'Dokumente'}`;
    }

    // Selection
    document.getElementById('selectionInfo').textContent = `${state.selection.length} ${state.selection.length === 1 ? 'Element' : 'Elemente'} gewählt`;

    // Text-Bearbeiten-Button + Eigenschaften-Panel nur bei markiertem Textfeld
    const editTextBtn = document.getElementById('editTextBtn');
    const textProps  = document.getElementById('textProps');
    const selEl = state.elements[state.selection[0]];
    if (selEl?.type === 'text') {
        editTextBtn?.classList.remove('hidden');
        textProps?.classList.remove('hidden');
        const fsInput = document.getElementById('fontSize');
        const ffSelect = document.getElementById('fontFamily');
        if (fsInput) fsInput.value = selEl.fontSize || 14;
        if (ffSelect) ffSelect.value = selEl.fontFamily || 'Arial, sans-serif';
    } else {
        editTextBtn?.classList.add('hidden');
        textProps?.classList.add('hidden');
    }

    // Paste Button aktivieren/deaktivieren
    const pasteBtn = document.getElementById('pasteBtn');
    if (pasteBtn) {
        if (state.clipboard) {
            pasteBtn.disabled = false;
            pasteBtn.classList.remove('disabled:opacity-50', 'disabled:cursor-not-allowed');
        } else {
            pasteBtn.disabled = true;
            pasteBtn.classList.add('disabled:opacity-50', 'disabled:cursor-not-allowed');
        }
    }

    // Dokumentmaße aktualisieren
    updateDocumentInfo();

    // Zoom
    document.getElementById('zoomSlider').value = state.zoom;
    document.getElementById('zoomPercent').textContent = `${Math.round(state.zoom)}%`;
}

function setZoom(value) {
    state.zoom = parseInt(value);
    const page = getCurrentPage();
    if (page) renderCanvas(page.id);
    updateUI();
}

function zoomIn() {
    setZoom(Math.min(state.zoom * 1.2, 500));
}

function zoomOut() {
    setZoom(Math.max(state.zoom / 1.2, 10));
}

function zoomFit() {
    setZoom(100);
}

function undo() {
    // TODO
}

function redo() {
    // TODO
}

function toggleTheme() {
    state.isDark = !state.isDark;
    document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', state.isDark ? 'dark' : 'light');
    document.getElementById('themeBtn').textContent = state.isDark ? '☀️' : '🌙';
}

// Tools
function selectTool(tool) {
    state.currentTool = tool;
    state.selection = [];
    
    // Update UI - map tool names to button IDs
    const toolIdMap = {
        'select': 'toolSelect',
        'text': 'toolText',
        'rectangle': 'toolRect',
        'circle': 'toolCircle',
        'line': 'toolLine',
        'triangle': 'toolTriangle',
    };
    
    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    const toolBtn = document.getElementById(toolIdMap[tool]);
    if (toolBtn) {
        toolBtn.classList.add('active');
    }
    
    // Show/hide tools toolbar
    const toolbar = document.getElementById('toolsToolbar');
    if (tool === 'select') {
        toolbar.classList.add('hidden');
    } else {
        toolbar.classList.remove('hidden');
    }
    
    const page = getCurrentPage();
    if (page) renderCanvas(page.id);
}

function addElement(type, x, y, width = 40, height = 40) {
    const page = getCurrentPage();
    if (!page) return null;

    const elementId = generateId();
    const layer = state.layers[page.layers[0]];
    
    const fillColor = document.getElementById('fillColor')?.value || '#000000';
    const strokeColor = document.getElementById('strokeColor')?.value || '#000000';

    const colors = {
        text: { color: fillColor, fontSize: 14, fontFamily: 'Arial, sans-serif' },
        rectangle: { color: fillColor, stroke: strokeColor },
        circle: { color: fillColor, stroke: strokeColor },
        line: { color: fillColor, stroke: strokeColor },
        triangle: { color: fillColor, stroke: strokeColor },
    };

    state.elements[elementId] = {
        id: elementId,
        type: type,
        x: pixelToMm(x),
        y: pixelToMm(y),
        width: pixelToMm(width),
        height: pixelToMm(height),
        ...colors[type],
        content: type === 'text' ? 'Text' : '',
    };

    if (layer) {
        layer.elements.push(elementId);
    }

    state.selection = [elementId];
    renderCanvas(page.id);
    updateUI();
    return elementId;
}

// Kopieren-Funktion
function copyElement() {
    if (state.selection.length === 0) {
        alert('Bitte wählen Sie ein Element zum Kopieren aus');
        return;
    }

    const elementId = state.selection[0];
    const element = state.elements[elementId];
    
    if (!element) return;
    
    // Kopiere das Element (deep copy)
    state.clipboard = JSON.parse(JSON.stringify(element));
    
    // Entferne die ID, damit beim Einfügen eine neue generiert wird
    delete state.clipboard.id;
    
    console.log('Element kopiert:', state.clipboard);
    updateUI();
}

// Einfügen-Funktion
function pasteElement() {
    if (!state.clipboard) {
        alert('Kein Element zum Einfügen vorhanden');
        return;
    }

    const page = getCurrentPage();
    if (!page) return;

    const layer = state.layers[page.layers[0]];
    if (!layer) return;

    // Erstelle neue ID für das eingefügte Element
    const elementId = generateId();
    
    // Kopiere den geklippten Element mit Offset (5mm nach rechts und unten)
    const newElement = {
        ...state.clipboard,
        id: elementId,
        x: state.clipboard.x + 5,
        y: state.clipboard.y + 5,
    };
    
    state.elements[elementId] = newElement;
    layer.elements.push(elementId);
    
    state.selection = [elementId];
    renderCanvas(page.id);
    updateUI();
    
    console.log('Element eingefügt:', newElement);
}

// Dokumentformat ändern
function changeDocumentFormat(format) {
    if (!format || !CARD_FORMATS[format]) return;
    
    const page = getCurrentPage();
    if (!page) return;

    const formatData = CARD_FORMATS[format];
    page.width = formatData.width;
    page.height = formatData.height;
    
    renderCanvas(page.id);
    updateDocumentInfo();
}

function changeBackgroundColor(color) {
    const page = getCurrentPage();
    if (!page) return;
    page.backgroundColor = color;
    document.getElementById('bgColorLabel').textContent = color.toUpperCase();
    renderCanvas(page.id);
}

// Dokumentmaße aktualisieren
function updateDocumentInfo() {
    const page = getCurrentPage();
    if (!page) {
        document.getElementById('documentSize').textContent = 'Keine Größe gewählt';
        document.getElementById('formatSelect').value = '';
        return;
    }

    const width = Math.round(page.width * 10) / 10;
    const height = Math.round(page.height * 10) / 10;
    
    document.getElementById('documentSize').textContent = `${width}mm × ${height}mm`;
    
    // Finde das aktuelle Format
    let currentFormat = '';
    for (const [key, format] of Object.entries(CARD_FORMATS)) {
        if (format.width === page.width && format.height === page.height) {
            currentFormat = key;
            break;
        }
    }
    document.getElementById('formatSelect').value = currentFormat;

    // Hintergrundfarbe synchronisieren
    const bg = page.backgroundColor || '#FFFFFF';
    const bgPicker = document.getElementById('bgColorPicker');
    const bgLabel = document.getElementById('bgColorLabel');
    if (bgPicker) bgPicker.value = bg;
    if (bgLabel) bgLabel.textContent = bg.toUpperCase();
}

// Helper function to convert screen coordinates to SVG coordinates
function screenToSVGCoordinates(e) {
    const canvas = document.getElementById('canvas');
    
    // Erstelle einen SVG-Punkt
    const pt = canvas.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    
    // Konvertiere zu SVG-Koordinaten
    const screenCTM = canvas.getScreenCTM();
    if (screenCTM) {
        const svgPt = pt.matrixTransform(screenCTM.inverse());
        return { x: svgPt.x, y: svgPt.y };
    }
    
    // Fallback (sollte nicht vorkommen)
    const canvasRect = canvas.getBoundingClientRect();
    return {
        x: (e.clientX - canvasRect.left) * 3.78,
        y: (e.clientY - canvasRect.top) * 3.78
    };
}

// Canvas Events
function setupCanvasEvents() {
    const canvas = document.getElementById('canvas');
    const canvasContainer = document.getElementById('canvasContainer');

    // Doppelklick auf canvas-Ebene — überlebt renderCanvas()
    canvas.addEventListener('dblclick', (e) => {
        const eleId = e.target.dataset?.eleid;
        if (eleId && state.elements[eleId]?.type === 'text') {
            e.stopPropagation();
            openTextEditor(eleId);
        }
    });

    canvasContainer.addEventListener('mousedown', (e) => {
        if (state.currentTool === 'select') return;
        
        const coords = screenToSVGCoordinates(e);
        
        state.isDragging = true;
        state.dragStart = coords;
        state.dragCurrent = coords;
    });

    // Globales mousemove/mouseup, damit das Verschieben auch außerhalb des Elements funktioniert
    document.addEventListener('mousemove', (e) => {
        if (!state.isMoving || !state.moveElementId) return;

        const coords = screenToSVGCoordinates(e);
        const dx = pixelToMm(coords.x - state.dragStart.x);
        const dy = pixelToMm(coords.y - state.dragStart.y);

        const el = state.elements[state.moveElementId];
        if (el) {
            el.x = state.moveOrigin.x + dx;
            el.y = state.moveOrigin.y + dy;
            const page = getCurrentPage();
            if (page) renderCanvas(page.id);
        }
    });

    document.addEventListener('mouseup', () => {
        if (state.isMoving) {
            state.isMoving = false;
            state.moveElementId = null;
        }
    });

    canvasContainer.addEventListener('mousemove', (e) => {
        if (!state.isDragging || state.currentTool === 'select') return;

        const coords = screenToSVGCoordinates(e);
        state.dragCurrent = coords;
        
        // Show guide in screen coordinates
        const guide = document.getElementById('drawingGuide');
        const canvasRect = canvas.getBoundingClientRect();
        const screenCTM = canvas.getScreenCTM();
        
        const width = Math.abs(coords.x - state.dragStart.x);
        const height = Math.abs(coords.y - state.dragStart.y);
        
        // Konvertiere SVG-Koordinaten zurück zu Screen-Koordinaten für CSS
        const topLeft = canvas.createSVGPoint();
        topLeft.x = Math.min(state.dragStart.x, coords.x);
        topLeft.y = Math.min(state.dragStart.y, coords.y);
        
        if (screenCTM) {
            const screenTopLeft = topLeft.matrixTransform(screenCTM);
            guide.style.left = screenTopLeft.x + 'px';
            guide.style.top = screenTopLeft.y + 'px';
            
            // Berechne Screen-Größe
            const bottomRight = canvas.createSVGPoint();
            bottomRight.x = topLeft.x + width;
            bottomRight.y = topLeft.y + height;
            const screenBottomRight = bottomRight.matrixTransform(screenCTM);
            
            guide.style.width = (screenBottomRight.x - screenTopLeft.x) + 'px';
            guide.style.height = (screenBottomRight.y - screenTopLeft.y) + 'px';
        }
        
        guide.style.display = 'block';
    });

    canvasContainer.addEventListener('mouseup', (e) => {
        if (!state.isDragging) return;

        state.isDragging = false;
        document.getElementById('drawingGuide').style.display = 'none';
        
        const width = Math.abs(state.dragCurrent.x - state.dragStart.x);
        const height = Math.abs(state.dragCurrent.y - state.dragStart.y);
        
        if (width > 10 && height > 10) {
            const minX = Math.min(state.dragStart.x, state.dragCurrent.x);
            const minY = Math.min(state.dragStart.y, state.dragCurrent.y);
            
            addElement(state.currentTool, minX, minY, width, height);
        }
    });

    // Click to add text quickly
    canvas.addEventListener('click', (e) => {
        if (state.currentTool !== 'text' || state.isDragging) return;
        
        const coords = screenToSVGCoordinates(e);
        addElement('text', coords.x, coords.y, 100, 30);
    });
}

function generateId() {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Initialize
window.addEventListener('DOMContentLoaded', () => {
    if (state.isDark) {
        document.documentElement.classList.add('dark');
        document.getElementById('themeBtn').textContent = '☀️';
    } else {
        document.getElementById('themeBtn').textContent = '🌙';
    }

    // Setup canvas events
    setupCanvasEvents();

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'z') {
            e.preventDefault();
            undo();
        } else if (e.ctrlKey && e.key === 'y') {
            e.preventDefault();
            redo();
        } else if (e.ctrlKey && e.key === 's') {
            e.preventDefault();
            saveProject();
        } else if (e.ctrlKey && e.key === 'c') {
            e.preventDefault();
            copyElement();
        } else if (e.ctrlKey && e.key === 'v') {
            e.preventDefault();
            pasteElement();
        } else if (e.key === 'Delete') {
            const page = getCurrentPage();
            state.selection.forEach(eleId => {
                const layer = state.layers[page.layers[0]];
                if (layer) {
                    layer.elements = layer.elements.filter(id => id !== eleId);
                }
                delete state.elements[eleId];
            });
            state.selection = [];
            if (page) renderCanvas(page.id);
            updateUI();
        } else if (e.key === 's') {
            e.preventDefault();
            selectTool('select');
        } else if (e.key === 't') {
            e.preventDefault();
            selectTool('text');
        } else if (e.key === 'r') {
            e.preventDefault();
            selectTool('rectangle');
        } else if (e.key === 'c') {
            e.preventDefault();
            selectTool('circle');
        }
    });
});

// Export Functions
function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function getDocumentName() {
    const doc = state.documents[state.currentProject?.documents[0]];
    return doc ? doc.name : 'Design';
}

// Projekt als .sgmd (JSON) speichern
function saveProject() {
    if (!state.currentProject) {
        alert('Kein Projekt zum Speichern vorhanden.');
        return;
    }
    const data = {
        version: 1,
        currentProject: state.currentProject,
        documents: state.documents,
        pages: state.pages,
        layers: state.layers,
        elements: state.elements,
    };
    const json = JSON.stringify(data, null, 2);
    const name = state.currentProject.name.replace(/[^a-z0-9_\-]/gi, '_');
    downloadFile(json, `${name}.sgmd`, 'application/json;charset=utf-8');
}

// Projekt aus .sgmd laden
function loadProject(input) {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (!data.version || !data.currentProject) {
                alert('Ungültige Projektdatei.');
                return;
            }
            // State komplett ersetzen
            state.currentProject = data.currentProject;
            state.documents    = data.documents  || {};
            state.pages        = data.pages      || {};
            state.layers       = data.layers     || {};
            state.elements     = data.elements   || {};
            state.selection    = [];
            state.clipboard    = null;

            document.getElementById('startScreen').style.display = 'none';
            document.getElementById('projectName').textContent = state.currentProject.name;
            updateUI();

            // Erste Seite rendern
            const firstDocId  = state.currentProject.documents[0];
            const firstPageId = state.documents[firstDocId]?.pages[0];
            if (firstPageId) renderCanvas(firstPageId);
        } catch (err) {
            alert('Fehler beim Laden: ' + err.message);
        }
    };
    reader.readAsText(file);
    // Input zurücksetzen damit dieselbe Datei erneut geladen werden kann
    input.value = '';
}

function exportSVG() {
    const page = getCurrentPage();
    if (!page) {
        alert('Keine Seite zum Exportieren vorhanden');
        return;
    }

    const layer = state.layers[page.layers[0]];
    const elements = layer?.elements.map(id => state.elements[id]).filter(Boolean) || [];

    // Baue sauberes standalone-SVG neu auf (nicht canvas.outerHTML mit Zoom-Artefakten)
    const w = page.width;
    const h = page.height;
    const px = (mm) => ((mm / 25.4) * 96).toFixed(3);

    const shapes = elements.map(el => {
        const x = px(el.x), y = px(el.y), ew = px(el.width), eh = px(el.height);
        switch (el.type) {
            case 'rectangle':
                return `<rect x="${x}" y="${y}" width="${ew}" height="${eh}" fill="${el.color}" stroke="${el.stroke}" stroke-width="1"/>`;
            case 'circle': {
                const cx = px(el.x + el.width / 2), cy = px(el.y + el.height / 2), r = px(el.width / 2);
                return `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${px(el.height / 2)}" fill="${el.color}" stroke="${el.stroke}" stroke-width="1"/>`;
            }
            case 'line':
                return `<line x1="${x}" y1="${y}" x2="${px(el.x + el.width)}" y2="${px(el.y + el.height)}" stroke="${el.stroke}" stroke-width="2"/>`;
            case 'triangle': {
                const pts = `${px(el.x + el.width/2)},${y} ${px(el.x + el.width)},${px(el.y + el.height)} ${x},${px(el.y + el.height)}`;
                return `<polygon points="${pts}" fill="${el.color}" stroke="${el.stroke}" stroke-width="1"/>`;
            }
            case 'text':
                return `<text x="${x}" y="${px(el.y + (el.fontSize||14))}" font-size="${el.fontSize||14}" fill="${el.color}" font-family="${el.fontFamily||'Arial,sans-serif'}">${el.content || ''}</text>`;
            default: return '';
        }
    }).join('\n  ');

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     width="${w}mm" height="${h}mm"
     viewBox="0 0 ${px(w)} ${px(h)}">
  <rect width="100%" height="100%" fill="${page.backgroundColor || '#FFFFFF'}"/>
  ${shapes}
</svg>`;

    const filename = `${getDocumentName()}_${new Date().toISOString().split('T')[0]}.svg`;
    downloadFile(svg, filename, 'image/svg+xml;charset=utf-8');
}

function exportPNG() {
    const page = getCurrentPage();
    if (!page) {
        alert('Keine Seite zum Exportieren vorhanden');
        return;
    }

    const dpi = 300;
    const scale = dpi / 96;
    const widthPx = mmToPixel(page.width) * scale;
    const heightPx = mmToPixel(page.height) * scale;

    // Erstelle Export Canvas
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = widthPx;
    exportCanvas.height = heightPx;
    const ctx = exportCanvas.getContext('2d');

    // Hintergrund
    ctx.fillStyle = page.backgroundColor || '#FFFFFF';
    ctx.fillRect(0, 0, widthPx, heightPx);

    // Zeichne alle Elemente direkt ins Canvas
    ctx.scale(scale, scale);
    
    const layer = state.layers[page.layers[0]];
    if (layer && layer.elements) {
        layer.elements.forEach(eleId => {
            const el = state.elements[eleId];
            if (!el) return;

            const x = mmToPixel(el.x);
            const y = mmToPixel(el.y);
            const w = mmToPixel(el.width);
            const h = mmToPixel(el.height);

            ctx.fillStyle = el.color || '#000000';
            ctx.strokeStyle = el.stroke || '#000000';
            ctx.lineWidth = 2;

            switch(el.type) {
                case 'rectangle':
                    ctx.fillRect(x, y, w, h);
                    ctx.strokeRect(x, y, w, h);
                    break;
                case 'circle':
                    ctx.beginPath();
                    ctx.ellipse(x + w/2, y + h/2, w/2, h/2, 0, 0, Math.PI*2);
                    ctx.fill();
                    ctx.stroke();
                    break;
                case 'line':
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x + w, y + h);
                    ctx.stroke();
                    break;
                case 'triangle':
                    ctx.beginPath();
                    ctx.moveTo(x + w/2, y);
                    ctx.lineTo(x + w, y + h);
                    ctx.lineTo(x, y + h);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                    break;
                case 'text':
                    ctx.font = `${el.fontSize || 14}px ${el.fontFamily || 'Arial'}`;
                    ctx.fillStyle = el.color || '#000000';
                    ctx.fillText(el.content || 'Text', x, y + h/2);
                    break;
            }
        });
    }

    // Speichere als PNG
    exportCanvas.toBlob((blob) => {
        const filename = `${getDocumentName()}_${new Date().toISOString().split('T')[0]}.png`;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        console.log('PNG exportiert:', filename);
    }, 'image/png');
}

function exportPDF() {
    const page = getCurrentPage();
    if (!page) {
        alert('Keine Seite zum Exportieren vorhanden');
        return;
    }

    // Prüfe ob jsPDF bereits geladen ist
    if (typeof jsPDF !== 'undefined') {
        performPDFExport(page);
        return;
    }

    // Versuche jsPDF zu laden
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    
    script.onload = () => {
        // Kurze Pause und dann exportieren
        setTimeout(() => {
            if (typeof jsPDF !== 'undefined') {
                performPDFExport(page);
            } else {
                exportPDFBrowserPrint(page);
            }
        }, 300);
    };

    script.onerror = () => {
        // Kein Internetzugang - verwende Browser Print als PDF
        exportPDFBrowserPrint(page);
    };

    document.head.appendChild(script);
}

// Browser-Print Fallback für PDF (offline-fähig)
function exportPDFBrowserPrint(page) {
    const canvas = document.getElementById('canvas');
    const widthMM = page.width;
    const heightMM = page.height;

    // Erstelle ein HTML-Dokument zum Drucken
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (!printWindow) {
        alert('Bitte Browser-Popup-Blocker für PDF Export deaktivieren. Alternativ: Als PNG exportieren und mit externem Tool zu PDF konvertieren.');
        return;
    }

    const svgContent = canvas.outerHTML;
    const docName = getDocumentName();

    printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${docName}</title>
    <style>
        @page { size: ${widthMM}mm ${heightMM}mm; margin: 0; }
        body { margin: 0; padding: 0; }
        svg { display: block; width: ${widthMM}mm; height: ${heightMM}mm; }
    </style>
</head>
<body>
    ${svgContent}
    <script>
        window.onload = function() {
            window.print();
            setTimeout(() => window.close(), 1000);
        };
    <\/script>
</body>
</html>`);
    printWindow.document.close();
}

function performPDFExport(page) {
    const dpi = 300;
    const scale = dpi / 96;
    
    const widthPx = mmToPixel(page.width) * scale;
    const heightPx = mmToPixel(page.height) * scale;

    // Erstelle temporäres Canvas
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = widthPx;
    tempCanvas.height = heightPx;
    
    const ctx = tempCanvas.getContext('2d');
    ctx.fillStyle = page.backgroundColor || '#FFFFFF';
    ctx.fillRect(0, 0, widthPx, heightPx);

    // Zeichne alle Elemente ins Canvas
    ctx.scale(scale, scale);
    
    const layer = state.layers[page.layers[0]];
    if (layer && layer.elements) {
        layer.elements.forEach(eleId => {
            const el = state.elements[eleId];
            if (!el) return;

            const x = mmToPixel(el.x);
            const y = mmToPixel(el.y);
            const w = mmToPixel(el.width);
            const h = mmToPixel(el.height);

            ctx.fillStyle = el.color || '#000000';
            ctx.strokeStyle = el.stroke || '#000000';
            ctx.lineWidth = 2;

            switch(el.type) {
                case 'rectangle':
                    ctx.fillRect(x, y, w, h);
                    ctx.strokeRect(x, y, w, h);
                    break;
                case 'circle':
                    ctx.beginPath();
                    ctx.ellipse(x + w/2, y + h/2, w/2, h/2, 0, 0, Math.PI*2);
                    ctx.fill();
                    ctx.stroke();
                    break;
                case 'line':
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x + w, y + h);
                    ctx.stroke();
                    break;
                case 'triangle':
                    ctx.beginPath();
                    ctx.moveTo(x + w/2, y);
                    ctx.lineTo(x + w, y + h);
                    ctx.lineTo(x, y + h);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                    break;
                case 'text':
                    ctx.font = `${el.fontSize || 14}px ${el.fontFamily || 'Arial'}`;
                    ctx.fillStyle = el.color || '#000000';
                    ctx.fillText(el.content || 'Text', x, y + h/2);
                    break;
            }
        });
    }

    // Versuche mit jsPDF zu exportieren
    if (typeof jsPDF === 'undefined') {
        alert('PDF-Modul wird noch geladen... Bitte versuchen Sie es in ein paar Sekunden erneut.');
        return;
    }

    tempCanvas.toBlob((blob) => {
        const imgUrl = URL.createObjectURL(blob);
        
        // Verwende jsPDF
        const { jsPDF } = window;
        try {
            const pdf = new jsPDF({
                orientation: page.width > page.height ? 'landscape' : 'portrait',
                unit: 'mm',
                format: [page.width, page.height]
            });

            // Füge Bild zur PDF hinzu
            pdf.addImage(imgUrl, 'PNG', 0, 0, page.width, page.height);

            // Speichern
            const filename = `${getDocumentName()}_${new Date().toISOString().split('T')[0]}.pdf`;
            pdf.save(filename);

            URL.revokeObjectURL(imgUrl);
            console.log('PDF exportiert:', filename);
        } catch (e) {
            console.error('PDF Fehler:', e);
            alert('PDF Export fehlgeschlagen. Bitte verwenden Sie PNG Export.');
            URL.revokeObjectURL(imgUrl);
        }
    }, 'image/png');
}

function exportPDFFallback(page) {
    alert('PDF Export erfordert externe Library. Bitte exportieren Sie als PNG und konvertieren Sie mit einem Tool ihrer Wahl.');
}

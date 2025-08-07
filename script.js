let parsedFrames = [];
let selectedFrameIndex = -1;
let isResizing = false;
let currentResizeHandle = null;
let currentFilter = '';
let filteredFrames = [];

// Frame structure definitions (can be customized based on your Excel file)
const frameStructures = {
    'default': [
        { name: 'Header', offset: 0, length: 2, type: 'HEX', description: 'Frame header (AA)' },
        { name: 'Length', offset: 2, length: 1, type: 'UINT8', description: 'Payload length' },
        { name: 'Command', offset: 3, length: 1, type: 'HEX', description: 'Command type' },
        { name: 'Device ID', offset: 4, length: 2, type: 'UINT16', description: 'Device identifier' },
        { name: 'Payload', offset: 6, length: -1, type: 'HEX', description: 'Data payload' },
        { name: 'Checksum', offset: -2, length: 2, type: 'HEX', description: 'Frame checksum (BB)' }
    ]
};

// Initialize resize functionality
function initializeResize() {
    const container = document.getElementById('container');
    const leftPanel = document.getElementById('leftPanel');
    const middlePanel = document.getElementById('middlePanel');
    const rightPanel = document.getElementById('rightPanel');
    const resizeHandle1 = document.getElementById('resizeHandle1');
    const resizeHandle2 = document.getElementById('resizeHandle2');

    console.log('Initializing resize functionality...');

    // Handle 1 - between left and middle panels
    resizeHandle1.addEventListener('mousedown', (e) => {
        console.log('Resize handle 1 clicked');
        isResizing = true;
        currentResizeHandle = 1;
        container.classList.add('resizing');
        
        const startX = e.clientX;
        const containerRect = container.getBoundingClientRect();
        const startLeftWidth = leftPanel.offsetWidth;
        const startMiddleWidth = middlePanel.offsetWidth;
        const totalWidth = containerRect.width - 20; // Subtract resize handles width
        
        console.log('Start widths:', { startLeftWidth, startMiddleWidth, totalWidth });
        
        function handleMouseMove(e) {
            if (!isResizing) return;
            
            const deltaX = e.clientX - startX;
            const newLeftWidth = Math.max(250, Math.min(totalWidth * 0.7, startLeftWidth + deltaX));
            const newMiddleWidth = Math.max(250, startMiddleWidth - deltaX);
            
            if (newLeftWidth >= 250 && newMiddleWidth >= 250) {
                const leftPercent = (newLeftWidth / totalWidth) * 100;
                const middlePercent = (newMiddleWidth / totalWidth) * 100;
                
                leftPanel.style.flex = `0 0 ${leftPercent}%`;
                middlePanel.style.flex = `0 0 ${middlePercent}%`;
                
                console.log('Resizing:', { leftPercent, middlePercent });
            }
        }
        
        function handleMouseUp() {
            console.log('Mouse up - stopping resize');
            isResizing = false;
            currentResizeHandle = null;
            container.classList.remove('resizing');
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            savePanelSizes();
        }
        
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        e.preventDefault();
    });

    // Handle 2 - between middle and right panels
    resizeHandle2.addEventListener('mousedown', (e) => {
        console.log('Resize handle 2 clicked');
        isResizing = true;
        currentResizeHandle = 2;
        container.classList.add('resizing');
        
        const startX = e.clientX;
        const containerRect = container.getBoundingClientRect();
        const startMiddleWidth = middlePanel.offsetWidth;
        const startRightWidth = rightPanel.offsetWidth;
        const totalWidth = containerRect.width - 20;
        
        function handleMouseMove(e) {
            if (!isResizing) return;
            
            const deltaX = e.clientX - startX;
            const newMiddleWidth = Math.max(250, startMiddleWidth + deltaX);
            const newRightWidth = Math.max(250, startRightWidth - deltaX);
            
            if (newMiddleWidth >= 250 && newRightWidth >= 250) {
                const middlePercent = (newMiddleWidth / totalWidth) * 100;
                const rightPercent = (newRightWidth / totalWidth) * 100;
                
                middlePanel.style.flex = `0 0 ${middlePercent}%`;
                rightPanel.style.flex = `0 0 ${rightPercent}%`;
                
                console.log('Resizing handle 2:', { middlePercent, rightPercent });
            }
        }
        
        function handleMouseUp() {
            console.log('Mouse up - stopping resize handle 2');
            isResizing = false;
            currentResizeHandle = null;
            container.classList.remove('resizing');
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            savePanelSizes();
        }
        
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        e.preventDefault();
    });
}

// Save panel sizes to localStorage
function savePanelSizes() {
    const leftPanel = document.getElementById('leftPanel');
    const middlePanel = document.getElementById('middlePanel');
    const rightPanel = document.getElementById('rightPanel');
    
    const sizes = {
        leftFlex: leftPanel.style.flex || '0 0 30%',
        middleFlex: middlePanel.style.flex || '0 0 35%',
        rightFlex: rightPanel.style.flex || '1'
    };
    
    localStorage.setItem('panelSizes', JSON.stringify(sizes));
    console.log('Saved panel sizes:', sizes);
}

// Load panel sizes from localStorage
function loadPanelSizes() {
    const savedSizes = localStorage.getItem('panelSizes');
    if (savedSizes) {
        const sizes = JSON.parse(savedSizes);
        const leftPanel = document.getElementById('leftPanel');
        const middlePanel = document.getElementById('middlePanel');
        const rightPanel = document.getElementById('rightPanel');
        
        leftPanel.style.flex = sizes.leftFlex;
        middlePanel.style.flex = sizes.middleFlex;
        rightPanel.style.flex = sizes.rightFlex;
        
        console.log('Loaded panel sizes:', sizes);
    }
}

// Reset panel sizes to default
function resetPanelSizes() {
    const leftPanel = document.getElementById('leftPanel');
    const middlePanel = document.getElementById('middlePanel');
    const rightPanel = document.getElementById('rightPanel');
    
    leftPanel.style.flex = '0 0 30%';
    middlePanel.style.flex = '0 0 35%';
    rightPanel.style.flex = '1';
    
    localStorage.removeItem('panelSizes');
    console.log('Reset panel sizes to default');
}

function parseData() {
    const input = document.getElementById('rawInput').value;
    const lines = input.split('\n').filter(line => line.trim());
    
    parsedFrames = [];
    
    lines.forEach((line, index) => {
        // Extract hex frames (pattern: AA...BB)
        const hexMatches = line.match(/AA[0-9A-Fa-f]*BB/g);
        if (hexMatches) {
            hexMatches.forEach(hex => {
                // Extract timestamp, source, and type from the line
                const parts = line.split('\t');
                const timestamp = parts[0] || 'Unknown';
                const source = parts[1] || 'Unknown';
                const type = parts[2] || 'Unknown';
                const deviceId = parts[3] || '';
                
                parsedFrames.push({
                    timestamp,
                    source,
                    type,
                    deviceId,
                    hexData: hex,
                    lineNumber: index + 1
                });
            });
        }
    });
    
    // Initialize filtered frames
    filteredFrames = [...parsedFrames];
    applyFilter(); // Apply current filter if any
}

function updateFrameList() {
    const frameList = document.getElementById('frameList');
    const frameCount = document.getElementById('frameCount');
    
    const totalFrames = parsedFrames.length;
    const visibleFrames = filteredFrames.length;
    
    if (currentFilter) {
        frameCount.textContent = `${visibleFrames}/${totalFrames} frames`;
        frameCount.style.background = visibleFrames < totalFrames ? '#ffc107' : '#667eea';
    } else {
        frameCount.textContent = `${totalFrames} frames`;
        frameCount.style.background = '#667eea';
    }
    
    if (filteredFrames.length === 0) {
        if (currentFilter && parsedFrames.length > 0) {
            frameList.innerHTML = '<div class="no-selection">No frames match the current filter. Try a different packet ID.</div>';
        } else {
            frameList.innerHTML = '<div class="no-selection">No frames detected. Paste your data in the left panel.</div>';
        }
        return;
    }
    
    frameList.innerHTML = filteredFrames.map((frame, filteredIndex) => {
        const originalIndex = getOriginalFrameIndex(filteredIndex);
        const isSelected = selectedFrameIndex === originalIndex;
        
        return `
            <div class="frame-item ${isSelected ? 'selected' : ''}" onclick="selectFrame(${originalIndex})">
                <button class="copy-btn" onclick="event.stopPropagation(); copyFrame('${frame.hexData}')">Copy</button>
                <div class="frame-header">
                    <span class="frame-time">${frame.timestamp}</span>
                    <span class="frame-type">${frame.type}</span>
                </div>
                <div class="frame-source">${frame.source} ${frame.deviceId}</div>
                <div class="frame-data">${frame.hexData}</div>
            </div>
        `;
    }).join('');
}

function selectFrame(index) {
    selectedFrameIndex = index;
    
    // Update selection visual
    document.querySelectorAll('.frame-item').forEach((item, i) => {
        item.classList.toggle('selected', i === index);
    });
    
    showFrameDetails(parsedFrames[index]);
    updateStats();
}

function showFrameDetails(frame) {
    const detailContent = document.getElementById('detailContent');
    const copyBtn = document.getElementById('copyFrameBtn');
    
    copyBtn.style.display = 'block';
    
    const hexBytes = frame.hexData.match(/.{2}/g) || [];
    const frameLength = hexBytes.length;
    
    // Parse fields based on structure
    const fields = parseFrameFields(frame.hexData);
    
    detailContent.innerHTML = `
        <div class="detail-section">
            <div class="detail-title">📊 Frame Information</div>
            <div class="detail-info">
                <div class="info-item">
                    <div class="info-label">Timestamp</div>
                    <div class="info-value">${frame.timestamp}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Source</div>
                    <div class="info-value">${frame.source}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Type</div>
                    <div class="info-value">${frame.type}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Length</div>
                    <div class="info-value">${frameLength} bytes</div>
                </div>
            </div>
        </div>
        
        <div class="detail-section">
            <div class="detail-title">🔢 Raw Hex Data</div>
            <div class="hex-display">${formatHexData(frame.hexData)}</div>
        </div>
        
        <div class="detail-section">
            <div class="detail-title">🔍 Parsed Fields</div>
            <table class="fields-table">
                <thead>
                    <tr>
                        <th>Field</th>
                        <th>Offset</th>
                        <th>Length</th>
                        <th>Type</th>
                        <th>Value</th>
                        <th>Description</th>
                    </tr>
                </thead>
                <tbody>
                    ${fields.map(field => `
                        <tr>
                            <td class="field-name">${field.name}</td>
                            <td>${field.offset}</td>
                            <td>${field.length}</td>
                            <td class="field-type">${field.type}</td>
                            <td class="field-value">${field.value}</td>
                            <td>${field.description}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function parseFrameFields(hexData) {
    const structure = frameStructures['default'];
    const hexBytes = hexData.match(/.{2}/g) || [];
    const fields = [];
    
    structure.forEach(fieldDef => {
        let offset = fieldDef.offset;
        let length = fieldDef.length;
        
        // Handle negative offsets (from end)
        if (offset < 0) {
            offset = hexBytes.length + offset;
        }
        
        // Handle variable length (-1 means to end minus checksum)
        if (length === -1) {
            length = hexBytes.length - offset - 2; // -2 for checksum
        }
        
        // Extract bytes
        const fieldBytes = hexBytes.slice(offset, offset + length);
        let value = '';
        
        switch (fieldDef.type) {
            case 'UINT8':
                value = fieldBytes.length > 0 ? parseInt(fieldBytes[0], 16).toString() : '0';
                break;
            case 'UINT16':
                if (fieldBytes.length >= 2) {
                    // Little endian
                    value = (parseInt(fieldBytes[1], 16) << 8 | parseInt(fieldBytes[0], 16)).toString();
                } else {
                    value = '0';
                }
                break;
            case 'UINT32':
                if (fieldBytes.length >= 4) {
                    // Little endian
                    value = (parseInt(fieldBytes[3], 16) << 24 | 
                           parseInt(fieldBytes[2], 16) << 16 | 
                           parseInt(fieldBytes[1], 16) << 8 | 
                           parseInt(fieldBytes[0], 16)).toString();
                } else {
                    value = '0';
                }
                break;
            case 'HEX':
            default:
                value = fieldBytes.join('').toUpperCase();
                break;
        }
        
        fields.push({
            name: fieldDef.name,
            offset: offset,
            length: length,
            type: fieldDef.type,
            value: value,
            description: fieldDef.description
        });
    });
    
    return fields;
}

// Filter functions
function applyFilter() {
    const filterInput = document.getElementById('packetIdFilter');
    currentFilter = filterInput.value.trim().toLowerCase();
    
    if (!currentFilter) {
        filteredFrames = [...parsedFrames];
    } else {
        filteredFrames = parsedFrames.filter(frame => {
            // Extract packet ID from different possible locations
            const packetIds = extractPacketIds(frame);
            return packetIds.some(id => id.toLowerCase().includes(currentFilter));
        });
    }
    
    updateFrameList();
    updateStats();
    
    // Reset selection if current selected frame is filtered out
    if (selectedFrameIndex >= 0 && !filteredFrames.includes(parsedFrames[selectedFrameIndex])) {
        selectedFrameIndex = -1;
        document.getElementById('detailContent').innerHTML = '<div class="no-selection">Select a frame from the middle panel to view detailed analysis.</div>';
        document.getElementById('copyFrameBtn').style.display = 'none';
    }
}

function extractPacketIds(frame) {
    const ids = [];
    
    // Add device ID from parsed data
    if (frame.deviceId) {
        ids.push(frame.deviceId);
    }
    
    // Extract command/packet ID from hex data (offset 3, 1 byte)
    if (frame.hexData && frame.hexData.length >= 8) {
        const commandByte = frame.hexData.substring(6, 8); // Position 3 (0-indexed), 2 chars
        ids.push(commandByte);
        ids.push('0x' + commandByte);
    }
    
    // Extract device ID from hex data (offset 4-5, 2 bytes)
    if (frame.hexData && frame.hexData.length >= 12) {
        const deviceIdBytes = frame.hexData.substring(8, 12); // Position 4-5, 4 chars
        ids.push(deviceIdBytes);
        ids.push('0x' + deviceIdBytes);
        
        // Also add as little-endian integer
        const deviceIdInt = parseInt(deviceIdBytes.substring(2, 4) + deviceIdBytes.substring(0, 2), 16);
        ids.push(deviceIdInt.toString());
        ids.push('0x' + deviceIdInt.toString(16).toUpperCase());
    }
    
    return ids;
}

function clearFilter() {
    document.getElementById('packetIdFilter').value = '';
    currentFilter = '';
    filteredFrames = [...parsedFrames];
    updateFrameList();
    updateStats();
}

function getFilteredFrameIndex(originalIndex) {
    const originalFrame = parsedFrames[originalIndex];
    return filteredFrames.indexOf(originalFrame);
}

function getOriginalFrameIndex(filteredIndex) {
    const filteredFrame = filteredFrames[filteredIndex];
    return parsedFrames.indexOf(filteredFrame);
}

function formatHexData(hexData) {
    return hexData.match(/.{2}/g).join(' ').toUpperCase();
}

function updateStats() {
    const stats = document.getElementById('stats');
    const totalFrames = document.getElementById('totalFrames');
    const visibleFrames = document.getElementById('visibleFrames');
    const selectedFrame = document.getElementById('selectedFrame');
    
    if (parsedFrames.length > 0) {
        stats.style.display = 'flex';
        totalFrames.textContent = parsedFrames.length;
        visibleFrames.textContent = filteredFrames.length;
        selectedFrame.textContent = selectedFrameIndex >= 0 ? `#${selectedFrameIndex + 1}` : 'None';
    } else {
        stats.style.display = 'none';
    }
}

function clearInput() {
    document.getElementById('rawInput').value = '';
    document.getElementById('packetIdFilter').value = '';
    parsedFrames = [];
    filteredFrames = [];
    selectedFrameIndex = -1;
    currentFilter = '';
    updateFrameList();
    updateStats();
    document.getElementById('detailContent').innerHTML = '<div class="no-selection">Select a frame from the middle panel to view detailed analysis.</div>';
    document.getElementById('copyFrameBtn').style.display = 'none';
}

function copyFrame(hexData) {
    navigator.clipboard.writeText(hexData).then(() => {
        // Visual feedback
        event.target.textContent = 'Copied!';
        setTimeout(() => {
            event.target.textContent = 'Copy';
        }, 1000);
    });
}

function copySelectedFrame() {
    if (selectedFrameIndex >= 0) {
        const frame = parsedFrames[selectedFrameIndex];
        navigator.clipboard.writeText(frame.hexData).then(() => {
            const btn = document.getElementById('copyFrameBtn');
            btn.textContent = 'Copied!';
            setTimeout(() => {
                btn.textContent = 'Copy Frame';
            }, 1000);
        });
    }
}

// Sample data for testing
function loadSampleData() {
    const sampleData = `08:02:10	clip/message/devices	device_packet	0x0A	0x014D	AAFF200A00170000090001014D00050103010203895DBB
08:02:10	lime/devices	packet	0xC4		AA14F0C4021908060802A0A0300003C01FFFFB8BB
08:02:10	lime/devices	packet	0x24		AA09F024120114BBBB
08:02:10	clip/message/devices	device_packet	0xC3		AA0720C302C3BB
08:02:09	lime/devices	ack	0x00		AA08F0007F0470BB
08:02:09	clip/message/devices	device_packet	0x7F		AA07207F0401BB`;
    
    document.getElementById('rawInput').value = sampleData;
    parseData();
}

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, initializing...');
    initializeResize();
    loadPanelSizes();
    
    // Load sample data for demonstration
    loadSampleData();
});

// Prevent text selection during resize
document.addEventListener('selectstart', function(e) {
    if (isResizing) {
        e.preventDefault();
    }
});

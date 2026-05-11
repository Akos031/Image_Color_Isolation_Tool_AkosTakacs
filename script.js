const imageInput = document.getElementById("imageInput");
const colorPicker = document.getElementById("colorPicker");
const colorHex = document.getElementById("colorHex");
const addColorBtn = document.getElementById("addColorBtn");

const toleranceRange = document.getElementById("toleranceRange");
const toleranceValue = document.getElementById("toleranceValue");

const invertCheckbox = document.getElementById("invertCheckbox");

const applyBtn = document.getElementById("applyBtn");
const resetBtn = document.getElementById("resetBtn");
const downloadBtn = document.getElementById("downloadBtn");
const downloadComparisonBtn = document.getElementById("downloadComparisonBtn");

const matchedPixelsText = document.getElementById("matchedPixels");
const matchedPercentageText = document.getElementById("matchedPercentage");

const selectedColorsContainer = document.getElementById("selectedColors");
const presetButtons = document.querySelectorAll(".preset-btn");

const originalCanvas = document.getElementById("originalCanvas");
const editedCanvas = document.getElementById("editedCanvas");

const originalCtx = originalCanvas.getContext("2d");
const editedCtx = editedCanvas.getContext("2d");

let loadedImage = null;
let originalImageData = null;
let selectedColors = ["#ff0000"];

imageInput.addEventListener("change", loadImage);
colorPicker.addEventListener("input", updateColorFromPicker);
colorHex.addEventListener("input", updateColorFromText);

addColorBtn.addEventListener("click", addCurrentColor);

toleranceRange.addEventListener("input", () => {
    toleranceValue.textContent = toleranceRange.value;
    autoApply();
});

invertCheckbox.addEventListener("change", autoApply);

applyBtn.addEventListener("click", applyEffect);
resetBtn.addEventListener("click", resetSettings);
downloadBtn.addEventListener("click", downloadImage);
downloadComparisonBtn.addEventListener("click", downloadComparisonImage);

originalCanvas.addEventListener("click", pickColorFromImage);
editedCanvas.addEventListener("click", pickColorFromImage);

presetButtons.forEach(button => {
    button.addEventListener("click", () => {
        const color = button.dataset.color;
        colorPicker.value = color;
        colorHex.value = color.toUpperCase();
        autoApply();
    });
});

renderSelectedColors();

function loadImage(event) {
    const file = event.target.files[0];

    if (!file) {
        return;
    }

    const reader = new FileReader();

    reader.onload = function (e) {
        const img = new Image();

        img.onload = function () {
            loadedImage = img;
            drawImage(img);
        };

        img.src = e.target.result;
    };

    reader.readAsDataURL(file);
}

function drawImage(img) {
    const maxWidth = 850;
    const maxHeight = 650;

    let width = img.width;
    let height = img.height;

    const ratio = Math.min(maxWidth / width, maxHeight / height, 1);

    width = Math.floor(width * ratio);
    height = Math.floor(height * ratio);

    originalCanvas.width = width;
    originalCanvas.height = height;
    editedCanvas.width = width;
    editedCanvas.height = height;

    originalCtx.clearRect(0, 0, width, height);
    editedCtx.clearRect(0, 0, width, height);

    originalCtx.drawImage(img, 0, 0, width, height);
    editedCtx.drawImage(img, 0, 0, width, height);

    originalImageData = originalCtx.getImageData(0, 0, width, height);

    applyEffect();
}

function addCurrentColor() {
    const color = normalizeHex(colorPicker.value);

    if (!selectedColors.includes(color)) {
        selectedColors.push(color);
        renderSelectedColors();
        autoApply();
    }
}

function removeColor(color) {
    selectedColors = selectedColors.filter(c => c !== color);

    if (selectedColors.length === 0) {
        selectedColors = [normalizeHex(colorPicker.value)];
    }

    renderSelectedColors();
    autoApply();
}

function renderSelectedColors() {
    selectedColorsContainer.innerHTML = "";

    selectedColors.forEach(color => {
        const chip = document.createElement("div");
        chip.className = "color-chip";

        const swatch = document.createElement("div");
        swatch.className = "color-chip-swatch";
        swatch.style.backgroundColor = color;

        const text = document.createElement("span");
        text.textContent = color.toUpperCase();

        const removeBtn = document.createElement("button");
        removeBtn.className = "remove-chip-btn";
        removeBtn.innerHTML = "&times;";
        removeBtn.title = "Remove color";
        removeBtn.addEventListener("click", () => removeColor(color));

        chip.appendChild(swatch);
        chip.appendChild(text);
        chip.appendChild(removeBtn);

        selectedColorsContainer.appendChild(chip);
    });
}

function applyEffect() {
    if (!originalImageData) {
        return;
    }

    const width = originalCanvas.width;
    const height = originalCanvas.height;

    const sourceImageData = originalCtx.getImageData(0, 0, width, height);
    const resultImageData = editedCtx.createImageData(width, height);

    const sourcePixels = sourceImageData.data;
    const resultPixels = resultImageData.data;

    const tolerance = Number(toleranceRange.value);
    const invert = invertCheckbox.checked;
    const selectedRgbColors = selectedColors.map(hex => hexToRgb(hex));

    let matchedPixels = 0;
    const totalPixels = width * height;

    for (let i = 0; i < sourcePixels.length; i += 4) {
        const r = sourcePixels[i];
        const g = sourcePixels[i + 1];
        const b = sourcePixels[i + 2];
        const a = sourcePixels[i + 3];

        let minDistance = Infinity;

        for (const color of selectedRgbColors) {
            const distance = colorDistance(r, g, b, color.r, color.g, color.b);

            if (distance < minDistance) {
                minDistance = distance;
            }
        }

        let isMatch = minDistance <= tolerance;

        if (invert) {
            isMatch = !isMatch;
        }

        if (isMatch) {
            matchedPixels++;

            resultPixels[i] = r;
            resultPixels[i + 1] = g;
            resultPixels[i + 2] = b;
            resultPixels[i + 3] = a;
        } else {
            const gray = Math.round((r + g + b) / 3);

            resultPixels[i] = gray;
            resultPixels[i + 1] = gray;
            resultPixels[i + 2] = gray;
            resultPixels[i + 3] = a;
        }
    }

    editedCtx.putImageData(resultImageData, 0, 0);
    updateStats(matchedPixels, totalPixels);
}

function updateColorFromPicker() {
    colorHex.value = colorPicker.value.toUpperCase();
    autoApply();
}

function updateColorFromText() {
    const value = colorHex.value.trim();

    if (/^#([A-Fa-f0-9]{6})$/.test(value)) {
        colorPicker.value = value;
        autoApply();
    }
}

function pickColorFromImage(event) {
    if (!loadedImage) {
        return;
    }

    const canvas = event.target;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = Math.floor((event.clientX - rect.left) * scaleX);
    const y = Math.floor((event.clientY - rect.top) * scaleY);

    const pixel = ctx.getImageData(x, y, 1, 1).data;
    const hex = rgbToHex(pixel[0], pixel[1], pixel[2]);

    colorPicker.value = hex;
    colorHex.value = hex.toUpperCase();

    autoApply();
}

function resetSettings() {
    colorPicker.value = "#ff0000";
    colorHex.value = "#FF0000";

    toleranceRange.value = 60;
    toleranceValue.textContent = "60";

    invertCheckbox.checked = false;

    selectedColors = ["#ff0000"];
    renderSelectedColors();

    if (loadedImage) {
        drawImage(loadedImage);
    } else {
        matchedPixelsText.textContent = "0";
        matchedPercentageText.textContent = "0%";
    }
}

function downloadImage() {
    if (!loadedImage) {
        alert("Please upload an image first.");
        return;
    }

    const link = document.createElement("a");
    link.download = "color-isolation.png";
    link.href = editedCanvas.toDataURL("image/png");
    link.click();
}

function downloadComparisonImage() {
    if (!loadedImage) {
        alert("Please upload an image first.");
        return;
    }

    const gap = 20;
    const labelHeight = 45;

    const width = originalCanvas.width;
    const height = originalCanvas.height;

    const comparisonCanvas = document.createElement("canvas");
    const comparisonCtx = comparisonCanvas.getContext("2d");

    comparisonCanvas.width = width * 2 + gap;
    comparisonCanvas.height = height + labelHeight;

    comparisonCtx.fillStyle = "#ffffff";
    comparisonCtx.fillRect(0, 0, comparisonCanvas.width, comparisonCanvas.height);

    comparisonCtx.fillStyle = "#111827";
    comparisonCtx.font = "bold 22px Arial";

    comparisonCtx.fillText("Original", 20, 30);
    comparisonCtx.fillText("Edited", width + gap + 20, 30);

    comparisonCtx.drawImage(originalCanvas, 0, labelHeight, width, height);
    comparisonCtx.drawImage(editedCanvas, width + gap, labelHeight, width, height);

    const link = document.createElement("a");
    link.download = "color-isolation-comparison.png";
    link.href = comparisonCanvas.toDataURL("image/png");
    link.click();
}

function updateStats(matchedPixels, totalPixels) {
    matchedPixelsText.textContent = matchedPixels.toLocaleString();

    const percentage = totalPixels === 0 ? 0 : (matchedPixels / totalPixels) * 100;
    matchedPercentageText.textContent = percentage.toFixed(2) + "%";
}

function autoApply() {
    if (loadedImage) {
        applyEffect();
    }
}

function colorDistance(r1, g1, b1, r2, g2, b2) {
    const redDiff = r1 - r2;
    const greenDiff = g1 - g2;
    const blueDiff = b1 - b2;

    return Math.sqrt(
        redDiff * redDiff +
        greenDiff * greenDiff +
        blueDiff * blueDiff
    );
}

function hexToRgb(hex) {
    const cleanHex = normalizeHex(hex).replace("#", "");

    return {
        r: parseInt(cleanHex.substring(0, 2), 16),
        g: parseInt(cleanHex.substring(2, 4), 16),
        b: parseInt(cleanHex.substring(4, 6), 16)
    };
}

function rgbToHex(r, g, b) {
    return "#" + componentToHex(r) + componentToHex(g) + componentToHex(b);
}

function componentToHex(value) {
    const hex = value.toString(16);
    return hex.length === 1 ? "0" + hex : hex;
}

function normalizeHex(value) {
    let hex = value.trim();

    if (!hex.startsWith("#")) {
        hex = "#" + hex;
    }

    if (!/^#([A-Fa-f0-9]{6})$/.test(hex)) {
        return "#ff0000";
    }

    return hex.toLowerCase();
}
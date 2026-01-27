(function() {
    const dataParts = [
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part0",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part1",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part2",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part3",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part4",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part5",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part6",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part7",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part8",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part9",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part10",
        "Build/DriftHunters_V156_Low_BR.data.unityweb.part11",
    ];

    const screen = document.createElement("div");
    screen.id = "loading-screen";
    Object.assign(screen.style, {
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        background: "#111",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        color: "#fff",
        fontFamily: "sans-serif",
        zIndex: 9999,
    });

    const wrapper = document.createElement("div");
    wrapper.style.position = "relative";
    wrapper.style.width = "120px";
    wrapper.style.height = "120px";

    // SVG progress circle
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "120");
    svg.setAttribute("height", "120");

    const circleBg = document.createElementNS(svgNS, "circle");
    circleBg.setAttribute("cx", "60");
    circleBg.setAttribute("cy", "60");
    circleBg.setAttribute("r", "54");
    circleBg.setAttribute("stroke", "#444");
    circleBg.setAttribute("stroke-width", "12");
    circleBg.setAttribute("fill", "none");

    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("id", "progress-circle");
    circle.setAttribute("cx", "60");
    circle.setAttribute("cy", "60");
    circle.setAttribute("r", "54");
    circle.setAttribute("stroke", "#4caf50");
    circle.setAttribute("stroke-width", "12");
    circle.setAttribute("fill", "none");
    circle.setAttribute("stroke-linecap", "round");
    circle.setAttribute("transform", "rotate(-90 60 60)");

    const circleLength = 2 * Math.PI * 54;
    circle.setAttribute("stroke-dasharray", circleLength);
    circle.setAttribute("stroke-dashoffset", circleLength);

    svg.appendChild(circleBg);
    svg.appendChild(circle);

    const textEl = document.createElement("div");
    textEl.id = "loading-text";
    Object.assign(textEl.style, {
        position: "absolute",
        top: "50%",
        left: "50%",
        transform: "translate(-50%,-50%)",
        fontSize: "24px",
        fontWeight: "bold",
    });
    textEl.textContent = "0%";

    wrapper.appendChild(svg);
    wrapper.appendChild(textEl);
    screen.appendChild(wrapper);
    // document.body.appendChild(screen);
    function safeAppend(el) {
        if (document.body) {
            document.body.appendChild(el);
        } else {
            setTimeout(() => safeAppend(el), 50);
        }
    }
    safeAppend(screen);

    function updateProgress(current, total) {
        const percent = Math.floor((current / total) * 100);
        textEl.textContent = percent + "%";
        const offset = circleLength - (percent / 100) * circleLength;
        circle.setAttribute("stroke-dashoffset", offset);
    }


    async function loadDataParts(parts) {
        let buffers = [];
        let cnt= 1;
        for (let url of parts) {
            console.log("Loading part:", url);
            let res = await fetch(url);
            let buf = await res.arrayBuffer();
            buffers.push(buf);
            updateProgress(cnt++, parts.length);
        }
        // ghép buffer
        let totalLength = buffers.reduce((s, b) => s + b.byteLength, 0);
        let merged = new Uint8Array(totalLength);
        let offset = 0;
        for (let b of buffers) {
            merged.set(new Uint8Array(b), offset);
            offset += b.byteLength;
        }
        setTimeout(() => {
            screen.style.display = "none";
        }, 2000);
        return merged.buffer;
    }

    const OriginalXHR = window.XMLHttpRequest;

    function PatchedXHR() {
        const xhr = new OriginalXHR();

        let targetUrl = null;
        let isDataFile = false;

        const open = xhr.open;
        xhr.open = function(method, url, async, user, pass) {
        targetUrl = url;
        isDataFile = url.endsWith(".data.unityweb");
        return open.apply(xhr, arguments);
        };

        const send = xhr.send;
        xhr.send = function(body) {
            if (isDataFile) {
                console.log("Intercept XHR for Unity data:", targetUrl);
                loadDataParts(dataParts).then(buffer => {
                // giả lập response
                Object.defineProperty(xhr, "response", { value: buffer });
                Object.defineProperty(xhr, "responseText", { value: "" });
                Object.defineProperty(xhr, "readyState", { value: 4 });
                Object.defineProperty(xhr, "status", { value: 200 });
                // gọi callback onload
                if (xhr.onload) xhr.onload();
                if (xhr.onreadystatechange) xhr.onreadystatechange();
                });
            } else {
                return send.apply(xhr, arguments);
            }
        };
        return xhr;
    }

    window.XMLHttpRequest = PatchedXHR;

    // Patch loader fetch
    var originalFetch = window.fetch;
    window.fetch = function(url, options) {
        if (url.endsWith(".data.unityweb")) {
            // load part and Response
            return loadDataParts(dataParts).then(buffer => {
                return new Response(buffer, {
                    headers: { "Content-Type": "application/octet-stream" }
                });
            });
        }
        return originalFetch(url, options);
    };
})();

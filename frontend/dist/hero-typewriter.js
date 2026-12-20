"use strict";
const target = document.querySelector(".hero-copy .lead[data-typewriter]");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function initializeTypewriter(target) {
    const fullText = target.textContent?.trim() ?? "";
    const source = target.cloneNode(true);
    const runs = [];
    function copyInlineNodes(sourceNode, targetNode) {
        for (const child of Array.from(sourceNode.childNodes)) {
            if (child.nodeType === Node.TEXT_NODE) {
                const textNode = document.createTextNode("");
                targetNode.appendChild(textNode);
                runs.push({ node: textNode, content: child.textContent ?? "" });
            }
            else if (child.nodeType === Node.ELEMENT_NODE) {
                const clonedElement = child.cloneNode(false);
                targetNode.appendChild(clonedElement);
                copyInlineNodes(child, clonedElement);
            }
        }
    }
    target.replaceChildren();
    copyInlineNodes(source, target);
    target.setAttribute("aria-label", fullText);
    target.setAttribute("aria-busy", "true");
    target.classList.add("is-typing");
    let runIndex = 0;
    let characterIndex = 0;
    function typeNextCharacter() {
        while (runIndex < runs.length) {
            const run = runs[runIndex];
            if (!run) {
                break;
            }
            if (characterIndex >= run.content.length) {
                runIndex += 1;
                characterIndex = 0;
                continue;
            }
            const character = run.content.charAt(characterIndex);
            run.node.appendData(character);
            characterIndex += 1;
            window.setTimeout(typeNextCharacter, /[,.!?;:]/.test(character) ? 140 : 18);
            return;
        }
        target.classList.remove("is-typing");
        target.setAttribute("aria-busy", "false");
    }
    typeNextCharacter();
}
if (target && !prefersReducedMotion) {
    initializeTypewriter(target);
}

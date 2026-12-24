
"use client";

import { useEffect } from "react";

export default function CustomCursor() {
  useEffect(() => {
    const cursor = document.createElement("img");

    cursor.id = "cinnamoroll-cursor";
    cursor.alt = "";
    cursor.draggable = false;
    cursor.src = "/cursors/cinnamoroll-cursor.webp";

    // 처음에는 숨겨두기
    cursor.style.display = "none";
    document.body.appendChild(cursor);

    document.documentElement.classList.add("cinna-active");

    const handleMove = (e: MouseEvent) => {
      cursor.style.left = `${e.clientX}px`;
      cursor.style.top = `${e.clientY}px`;
      cursor.style.display = "block";
      console.log("Cinna cursor:", cursor.src, cursor.getBoundingClientRect());
    };

    const handleLeave = () => {
      cursor.style.display = "none";
    };

    const handleEnter = () => {
      cursor.style.display = "block";
    };

    window.addEventListener("mousemove", handleMove);
    document.addEventListener("mouseleave", handleLeave);
    document.addEventListener("mouseenter", handleEnter);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseleave", handleLeave);
      document.removeEventListener("mouseenter", handleEnter);

      cursor.remove();
      document.documentElement.classList.remove("cinna-active");
    };
  }, []);

  return null;
}

"use client";

import React from "react";
import Tooltip from "./Tooltip";

interface InfoTooltipProps {
    content: React.ReactNode;
    size?: number; // Size of the icon
    className?: string; // allow overrides on the outer Tooltip container
    iconClassName?: string; // styling for the ⓘ icon
    isNested?: boolean; // Whether this is inside another tooltip
}

export default function InfoTooltip({
    content,
    size = 14,
    className = "",
    iconClassName = "text-gray-400 hover:text-gray-600 transition-colors",
    isNested = false
}: InfoTooltipProps) {
    return (
        <Tooltip content={content} className={className} isNested={isNested}>
            {/* Simple Information Icon (Circle with "i") */}
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                width={size}
                height={size}
                className={iconClassName}
            >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-4" />
                <path d="M12 8h.01" />
            </svg>
        </Tooltip>
    );
}

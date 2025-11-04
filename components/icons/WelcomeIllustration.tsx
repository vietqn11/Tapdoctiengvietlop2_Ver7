import React from 'react';

const WelcomeIllustration: React.FC = () => (
<svg viewBox="0 0 300 250" xmlns="http://www.w3.org/2000/svg">
    {/* Background */}
    <rect width="300" height="250" fill="#E0F7FA" />
    <path d="M -10 180 C 80 160, 220 190, 310 170 V 250 H -10 Z" fill="#98D8AA" />
    <path d="M -10 200 C 80 180, 220 210, 310 190 V 250 H -10 Z" fill="#77C689" />

    {/* Clouds */}
    <circle cx="70" cy="60" r="20" fill="white" />
    <circle cx="100" cy="55" r="25" fill="white" />
    <circle cx="130" cy="65" r="20" fill="white" />
    <circle cx="220" cy="40" r="15" fill="white" />
    <circle cx="240" cy="35" r="20" fill="white" />

    {/* Path */}
    <path d="M 120 250 C 130 200, 170 200, 180 250 L 120 250" fill="#F3EAD5" />

    {/* Trees */}
    <g transform="translate(40 180)">
        <path d="M 0 0 C 20 -50, 60 -50, 80 0 Z" fill="#4CAF50"/>
        <rect x="35" y="0" width="10" height="20" fill="#8B5742"/>
    </g>
     <g transform="translate(200 160)">
        <path d="M 0 0 C 20 -60, 70 -60, 90 0 Z" fill="#5DBB63"/>
        <rect x="40" y="0" width="10" height="30" fill="#8B5742"/>
    </g>
    
    {/* Roses */}
    <g>
        <circle cx="90" cy="210" r="5" fill="#E53935"/>
        <circle cx="80" cy="220" r="4" fill="#E53935"/>
        <circle cx="95" cy="225" r="5" fill="#E53935"/>
    </g>
     <g>
        <circle cx="210" cy="200" r="5" fill="#E53935"/>
        <circle cx="220" cy="205" r="4" fill="#E53935"/>
    </g>
    
    {/* Characters */}
    <g transform="translate(150, 160)">
        
        {/* Girl */}
        <g transform="translate(-20, 0)">
            {/* Legs & Shoes */}
            <rect x="-8" y="40" width="5" height="15" fill="#FFDAB9" />
            <rect x="3" y="40" width="5" height="15" fill="#FFDAB9" />
            <ellipse cx="-5.5" cy="55" rx="5" ry="3" fill="#D32F2F" />
            <ellipse cx="5.5" cy="55" rx="5" ry="3" fill="#D32F2F" />
            {/* Skirt */}
            <path d="M -15 25 L 15 25 L 12 45 L -12 45 Z" fill="#FBC02D" />
            {/* Torso */}
            <path d="M -12 5 a 12 12 0 0 1 24 0 V 25 H -12 Z" fill="#C62828" />
            {/* Arms */}
            <path d="M -11 12 C -20 20, -20 30, -15 35" stroke="#FFDAB9" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M 11 12 C 15 15, 15 15, 5 25" stroke="#FFDAB9" strokeWidth="5" fill="none" strokeLinecap="round" />
            {/* Head & Hair */}
            <circle cx="0" cy="-5" r="15" fill="#FFDAB9" />
            <path d="M -15 -5 A 15 15 0 0 1 15 -5 C 15 -18 -15 -18 -15 -5 Z" fill="#422918" />
            <path d="M 13 -10 C 25 0, 20 15, 15 10 C 15 5, 20 -5, 13 -10 Z" fill="#422918" />
            <circle cx="13" cy="-10" r="3" fill="#D32F2F"/>
            {/* Face */}
            <circle cx="-5" cy="-8" r="1" fill="black" />
            <circle cx="5" cy="-8" r="1" fill="black" />
            <path d="M -4 -2 C 0 2, 4 -2" stroke="black" strokeWidth="1" fill="none" strokeLinecap="round" />
        </g>

        {/* Boy */}
        <g transform="translate(20, 0)">
            {/* Legs & Shoes */}
            <rect x="-10" y="45" width="7" height="18" fill="#1E3A8A" />
            <rect x="3" y="45" width="7" height="18" fill="#1E3A8A" />
            <rect x="-10" y="63" width="7" height="4" fill="white" />
            <rect x="3" y="63" width="7" height="4" fill="white" />
            <ellipse cx="-6.5" cy="67" rx="6" ry="3" fill="#8D6E63" />
            <ellipse cx="6.5" cy="67" rx="6" ry="3" fill="#8D6E63" />
            {/* Torso */}
            <path d="M -15 10 a 15 15 0 0 1 30 0 V 45 H -15 Z" fill="#42A5F5" />
             {/* Arms */}
            <path d="M 14 15 C 25 25, 25 35, 18 40" stroke="#FFDAB9" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M -14 15 C -18 18, -18 18, -5 28" stroke="#FFDAB9" strokeWidth="5" fill="none" strokeLinecap="round" />
            {/* Head & Hair */}
            <circle cx="0" cy="-5" r="15" fill="#FFDAB9" />
            <path d="M -15 -5 A 15 15 0 0 1 15 -5 C 15 -18 -15 -18 -15 -5 Z" fill="#422918" />
            {/* Face */}
            <circle cx="-5" cy="-8" r="1" fill="black" />
            <circle cx="5" cy="-8" r="1" fill="black" />
            <path d="M -4 -2 C 0 2, 4 -2" stroke="black" strokeWidth="1" fill="none" strokeLinecap="round" />
        </g>
        
    </g>
    
    {/* Birds */}
    <g transform="translate(0, -10)">
        <path d="M 130 70 Q 140 65, 150 70" stroke="#607D8B" strokeWidth="2" fill="none" strokeLinecap="round"/>
        <path d="M 160 60 Q 170 55, 180 60" stroke="#607D8B" strokeWidth="2" fill="none" strokeLinecap="round"/>
    </g>

</svg>
);

export default WelcomeIllustration;
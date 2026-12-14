function colors(altColorChar, textToTranslate) {
    const colorMap = {
        [`${altColorChar}0`]: '\x1b[30m',   
        [`${altColorChar}1`]: '\x1b[34m',   
        [`${altColorChar}2`]: '\x1b[32m',   
        [`${altColorChar}3`]: '\x1b[36m',   
        [`${altColorChar}4`]: '\x1b[31m',   
        [`${altColorChar}5`]: '\x1b[35m',   
        [`${altColorChar}6`]: '\x1b[33m',   
        [`${altColorChar}7`]: '\x1b[37m',   
        [`${altColorChar}8`]: '\x1b[90m',   
        [`${altColorChar}9`]: '\x1b[94m',   
        [`${altColorChar}a`]: '\x1b[92m',   
        [`${altColorChar}b`]: '\x1b[96m',   
        [`${altColorChar}c`]: '\x1b[91m',   
        [`${altColorChar}d`]: '\x1b[95m',   
        [`${altColorChar}e`]: '\x1b[93m',   
        [`${altColorChar}f`]: '\x1b[97m',   
        [`${altColorChar}r`]: '\x1b[0m',    
    };

    const regex = new RegExp(`${altColorChar}([0-9a-fr])`, 'g');
    return textToTranslate.replace(regex, (match, code) => colorMap[`${altColorChar}${code}`] || '');
};

export default colors;

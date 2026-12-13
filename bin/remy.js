#!/usr/bin/env node

import process from 'node:process';
import glob from 'glob';
import remy from '../lib/remy.js';
import info from '../package.json' with {
    type: 'json',
};

const [arg] = process.argv.slice(2);

if (/^-(v|-version)$/.test(arg))
    version();
else if (!arg || /^-(h|-help)$/.test(arg))
    await help();
else
    glob(arg, (error, files) => {
        const [name] = files;
        
        if (!name)
            error = Error('file not found');
        
        if (error)
            return console.error(error.message);
        
        main(name);
    });

function main(name) {
    const rm = remy(name);
    
    rm.on('error', (error) => {
        console.error(error.message);
        rm.continue();
    });
    
    rm.on('progress', (percent) => {
        process.stdout.write(`\r${percent}%`);
    });
    
    rm.on('end', () => {
        process.stdout.write('\n');
    });
}

function version() {
    console.log(`v${info.version}`);
}

async function help() {
    const bin = await import('../json/bin.json', {
        with: {
            type: 'json',
        },
    });
    
    const usage = `Usage: ${info().name} [path]`;
    
    console.log(usage);
    console.log('Options:');
    
    for (const name of Object.keys(bin)) {
        const line = `  ${name} ${bin[name]}`;
        console.log(line);
    }
}

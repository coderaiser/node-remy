import process from 'node:process';
import path from 'node:path';
import {EventEmitter} from 'node:events';
import {inherits, promisify} from 'node:util';
import {remove as _remove} from 'redzip';
import findit from 'findit2';
import {tryToCatch} from 'try-to-catch';

const isString = (a) => typeof a === 'string';

inherits(Remy, EventEmitter);

export const remy = (from, names, overrides = {}) => {
    check(from);
    
    if (!names) {
        names = [
            path.basename(from),
        ];
        
        from = path.dirname(from);
    }
    
    return new Remy(from, names, overrides);
};

function Remy(from, files, overrides) {
    const {remove = _remove} = overrides;
    
    this._remove = remove;
    this._i = 0;
    this._files = [];
    
    this._percent = 0;
    this._percentPrev = 0;
    
    // istanbul ignore next
    const onError = (e) => this.emit('error', e);
    
    process.nextTick(() => {
        this
            ._start(from, files)
            .catch(onError);
    });
}

Remy.prototype._start = async function(from, files) {
    await this._parallel(from, files);
    
    this._n = this._files.length;
    
    await this._rmAll();
};

Remy.prototype._parallel = async function(from, files) {
    const promises = [];
    
    for (const name of files) {
        const full = path.join(from, name);
        promises.push(this._findFiles(full));
    }
    
    return Promise.all(promises);
};

Remy.prototype.continue = function() {
    this._pause = false;
    
    if (!this._files.length)
        return;
    
    this._rmAll();
};

Remy.prototype.pause = function() {
    this._pause = true;
};

Remy.prototype.abort = function() {
    this._abort = true;
};

Remy.prototype._rmAll = async function() {
    const name = this._files.pop();
    
    if (!name || this._abort)
        return this.emit('end');
    
    const [error] = await tryToCatch(this._remove, name);
    
    this._progress();
    this.emit('file', name);
    
    if (error)
        return this.emit('error', error);
    
    if (this._pause)
        return;
    
    return this._rmAll();
};

Remy.prototype._findFiles = promisify(function(filename, fn) {
    const finder = findit(filename);
    
    const onError = (error) => {
        this._files.push(error.path);
    };
    
    const onFile = (name) => {
        this._files.push(name);
    };
    
    finder.on('file', onFile);
    finder.on('directory', onFile);
    finder.on('error', onError);
    finder.on('link', onFile);
    finder.on('end', fn);
});

Remy.prototype._progress = function() {
    ++this._i;
    
    const value = Math.round(this._i * 100 / this._n);
    
    this._percent = value;
    
    if (this._percent === this._percentPrev)
        return;
    
    this._percentPrev = value;
    this.emit('progress', value);
};

function check(from) {
    if (!isString(from))
        throw Error('from should be a string!');
}

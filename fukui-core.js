(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.FukuiCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const NUMBER = '[-+]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[EeDd][-+]?\\d+)?';

    function numberValue(value) {
        return Number(value.replace(/[dD]/g, 'E'));
    }

    function canonicalElement(value) {
        const match = String(value || '').match(/^([A-Za-z]{1,3})/);
        if (!match) return null;
        return match[1][0].toUpperCase() + match[1].slice(1).toLowerCase();
    }

    function parseGeometryBlock(lines, headerIndex) {
        const atoms = [];
        let started = false;
        for (let i = headerIndex + 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line || /^-+$/.test(line) || /^atom\b/i.test(line)) {
                if (started && !line) break;
                continue;
            }
            const parts = line.split(/\s+/);
            const offset = /^\d+$/.test(parts[0]) ? 1 : 0;
            const element = canonicalElement(parts[offset]);
            const xyz = parts.slice(offset + 1, offset + 4).map(numberValue);
            if (!element || xyz.length !== 3 || xyz.some(v => !Number.isFinite(v))) {
                if (started) break;
                continue;
            }
            atoms.push({ index: atoms.length, element, x: xyz[0], y: xyz[1], z: xyz[2] });
            started = true;
        }
        return atoms;
    }

    function parseHirshfeldBlock(lines, headerIndex) {
        const rows = [];
        let total = null;
        let started = false;
        const rowPattern = new RegExp('^(\\d+)\\s+([A-Za-z]{1,3})\\s*:?[ \\t]*(' + NUMBER + ')(?:\\s+(' + NUMBER + '))?');
        const totalPattern = new RegExp('^TOTAL\\s+(' + NUMBER + ')(?:\\s+(' + NUMBER + '))?', 'i');
        for (let i = headerIndex + 1; i < lines.length; i++) {
            const line = lines[i].trim();
            const row = line.match(rowPattern);
            if (row) {
                const index = Number(row[1]);
                rows.push({ index, element: canonicalElement(row[2]), charge: numberValue(row[3]), spin: row[4] === undefined ? null : numberValue(row[4]) });
                started = true;
                continue;
            }
            const totalMatch = line.match(totalPattern);
            if (totalMatch && started) {
                total = { charge: numberValue(totalMatch[1]), spin: totalMatch[2] === undefined ? null : numberValue(totalMatch[2]) };
                break;
            }
            if (started && (/^\s*-{3,}/.test(line) || /^(?:MULLIKEN|LOEWDIN|MBIS|CARTESIAN|TOTAL RUN TIME|TIMINGS)\b/i.test(line))) break;
        }
        return { rows, total };
    }

    function lastIntegerMatch(text, patterns) {
        let result = null;
        patterns.forEach(pattern => {
            for (const match of text.matchAll(pattern)) result = Number(match[1]);
        });
        return result;
    }

    function lastTextMatch(text, patterns) {
        let result = null;
        patterns.forEach(pattern => {
            for (const match of text.matchAll(pattern)) result = match[1];
        });
        return result;
    }

    function parseOrcaOutput(text) {
        if (typeof text !== 'string' || !text.trim()) throw new Error('O ficheiro está vazio.');
        const lines = text.split(/\r?\n/);
        const geometries = [];
        const hirshfeldBlocks = [];

        lines.forEach((line, index) => {
            const upper = line.toUpperCase();
            if (upper.includes('CARTESIAN COORDINATES') && /ANGSTR(?:O|OE)M/.test(upper)) {
                const atoms = parseGeometryBlock(lines, index);
                if (atoms.length) geometries.push({ headerIndex: index, atoms });
            }
            if (upper.includes('HIRSHFELD ANALYSIS')) {
                const block = parseHirshfeldBlock(lines, index);
                if (block.rows.length) hirshfeldBlocks.push({ headerIndex: index, ...block });
            }
        });

        if (!geometries.length) throw new Error('Nenhum bloco de coordenadas cartesianas em ångström foi encontrado.');
        if (!hirshfeldBlocks.length) throw new Error('Nenhum bloco HIRSHFELD ANALYSIS com cargas foi encontrado. Execute o ORCA com ! Hirshfeld.');

        const chargeBlock = hirshfeldBlocks[hirshfeldBlocks.length - 1];
        const geometryCandidates = geometries.filter(g => g.headerIndex < chargeBlock.headerIndex);
        if (!geometryCandidates.length) throw new Error('Não foi encontrada uma geometria anterior ao último bloco Hirshfeld; não é possível associar cargas e átomos com segurança.');
        const geometry = geometryCandidates[geometryCandidates.length - 1];
        const coordinates = geometry.atoms;

        if (chargeBlock.rows.length !== coordinates.length) {
            throw new Error(`O último bloco Hirshfeld tem ${chargeBlock.rows.length} cargas, mas a geometria associada tem ${coordinates.length} átomos.`);
        }
        chargeBlock.rows.forEach((row, position) => {
            if (row.index !== position) throw new Error(`Índices Hirshfeld incompletos ou fora de ordem: esperado ${position}, encontrado ${row.index}.`);
            if (row.element !== coordinates[position].element) {
                throw new Error(`Elemento incompatível no átomo ${position + 1}: geometria ${coordinates[position].element}, Hirshfeld ${row.element}.`);
            }
            if (!Number.isFinite(row.charge)) throw new Error(`Carga Hirshfeld inválida no átomo ${position + 1}.`);
        });
        if (!chargeBlock.total || !Number.isFinite(chargeBlock.total.charge)) {
            throw new Error('O último bloco Hirshfeld não contém a linha TOTAL; o bloco pode estar truncado.');
        }

        let lastNormalTerminationLine = -1;
        lines.forEach((line, index) => {
            if (/ORCA TERMINATED NORMALLY/i.test(line)) lastNormalTerminationLine = index;
        });
        const normallyTerminated = lastNormalTerminationLine > chargeBlock.headerIndex;
        if (!normallyTerminated) throw new Error('O output não contém “ORCA TERMINATED NORMALLY”; o cálculo pode estar incompleto ou interrompido.');

        const molecularCharge = lastIntegerMatch(text, [
            /^\s*Total Charge\s+Charge\s+(?:\.{2,}\s*)?(-?\d+)\s*$/gim,
            /^\s*Total Charge\s*[:=]?\s*(?:\.{2,}\s*)?(-?\d+)\s*$/gim,
            /^\s*\*\s*xyz(?:file)?\s+(-?\d+)\s+\d+/gim
        ]);
        const multiplicity = lastIntegerMatch(text, [
            /^\s*Multiplicity\s+Mult\s+(?:\.{2,}\s*)?(\d+)\s*$/gim,
            /^\s*Multiplicity\s*[:=]?\s*(?:\.{2,}\s*)?(\d+)\s*$/gim,
            /^\s*\*\s*xyz(?:file)?\s+-?\d+\s+(\d+)/gim
        ]);
        const hfType = lastTextMatch(text, [
            /^\s*Hartree-Fock type\s+HFTyp\s+(?:\.{2,}\s*)?([A-Za-z][A-Za-z0-9-]*)\s*$/gim,
            /^\s*HFTyp\s*[:=]\s*([A-Za-z][A-Za-z0-9-]*)\s*$/gim
        ]);
        const chargeSum = chargeBlock.rows.reduce((sum, row) => sum + row.charge, 0);
        const warnings = [];
        if (Math.abs(chargeSum - chargeBlock.total.charge) > 0.002) {
            warnings.push(`A soma das linhas Hirshfeld (${chargeSum.toFixed(6)}) difere da linha TOTAL (${chargeBlock.total.charge.toFixed(6)}).`);
        }
        if (geometries.length > 1) warnings.push(`${geometries.length} geometrias encontradas; foi usada a última geometria anterior ao último bloco Hirshfeld completo.`);
        if (hirshfeldBlocks.length > 1) warnings.push(`${hirshfeldBlocks.length} blocos Hirshfeld encontrados; foi usado o último bloco completo e compatível.`);
        if (molecularCharge !== null && Math.abs(chargeSum - molecularCharge) > 0.02) {
            warnings.push(`A soma das cargas Hirshfeld (${chargeSum.toFixed(4)}) difere da carga molecular declarada (${molecularCharge}) em mais de 0,02 e.`);
        }
        const unrestricted = /^(?:UHF|UKS|UNRESTRICTED)$/i.test(hfType || '') || (multiplicity !== null && multiplicity > 1);

        return {
            coordinates,
            hirshfeldCharges: chargeBlock.rows.map(row => row.charge),
            hirshfeldRows: chargeBlock.rows,
            hirshfeldTotal: chargeBlock.total,
            chargeSum,
            molecularCharge,
            multiplicity,
            hfType,
            unrestricted,
            normallyTerminated,
            geometryBlockCount: geometries.length,
            hirshfeldBlockCount: hirshfeldBlocks.length,
            selectedGeometryLine: geometry.headerIndex + 1,
            selectedHirshfeldLine: chargeBlock.headerIndex + 1,
            warnings
        };
    }

    function pairwiseDistanceRmsd(reference, candidate) {
        if (reference.length !== candidate.length || reference.length < 2) return 0;
        let sumSquared = 0;
        let count = 0;
        for (let i = 0; i < reference.length; i++) {
            for (let j = i + 1; j < reference.length; j++) {
                const distance = (atoms, a, b) => Math.hypot(atoms[a].x - atoms[b].x, atoms[a].y - atoms[b].y, atoms[a].z - atoms[b].z);
                const delta = distance(reference, i, j) - distance(candidate, i, j);
                sumSquared += delta * delta;
                count++;
            }
        }
        return Math.sqrt(sumSquared / count);
    }

    function maximumCoordinateDeviation(reference, candidate) {
        if (reference.length !== candidate.length) return Infinity;
        let maximum = 0;
        for (let i = 0; i < reference.length; i++) {
            maximum = Math.max(
                maximum,
                Math.abs(reference[i].x - candidate[i].x),
                Math.abs(reference[i].y - candidate[i].y),
                Math.abs(reference[i].z - candidate[i].z)
            );
        }
        return maximum;
    }

    function validateTriplet(neutral, cation, anion, options = {}) {
        const geometryProtocol = options.geometryProtocol || 'vertical';
        const coordinateTolerance = options.coordinateTolerance ?? 0.001;
        if (geometryProtocol !== 'vertical') throw new Error(`Protocolo geométrico não suportado: ${geometryProtocol}.`);
        if (!Number.isFinite(coordinateTolerance) || coordinateTolerance < 0) throw new Error('A tolerância geométrica deve ser um número não negativo.');
        const datasets = [{ label: 'neutro', data: neutral }, { label: 'cátion', data: cation }, { label: 'ânion', data: anion }];
        const count = neutral.coordinates.length;
        datasets.forEach(({ label, data }) => {
            if (data.coordinates.length !== count) throw new Error(`Número de átomos incompatível: neutro ${count}, ${label} ${data.coordinates.length}.`);
            if (data.hirshfeldCharges.length !== count) throw new Error(`O ficheiro ${label} não contém exatamente uma carga Hirshfeld por átomo.`);
        });
        for (let i = 0; i < count; i++) {
            const elements = datasets.map(item => item.data.coordinates[i].element);
            if (!elements.every(element => element === elements[0])) {
                throw new Error(`Ordem/elemento incompatível no átomo ${i + 1}: neutro ${elements[0]}, cátion ${elements[1]}, ânion ${elements[2]}.`);
            }
        }

        const warnings = datasets.flatMap(item => item.data.warnings.map(warning => `${item.label}: ${warning}`));
        const rmsdCation = pairwiseDistanceRmsd(neutral.coordinates, cation.coordinates);
        const rmsdAnion = pairwiseDistanceRmsd(neutral.coordinates, anion.coordinates);
        const maxDeviationCation = maximumCoordinateDeviation(neutral.coordinates, cation.coordinates);
        const maxDeviationAnion = maximumCoordinateDeviation(neutral.coordinates, anion.coordinates);
        const comparisonTolerance = coordinateTolerance + 1e-12;
        if (maxDeviationCation > comparisonTolerance || maxDeviationAnion > comparisonTolerance) {
            throw new Error(
                `O protocolo vertical exige a mesma geometria nos três estados (tolerância ${coordinateTolerance.toFixed(4)} Å por coordenada). ` +
                `Desvios máximos: cátion ${maxDeviationCation.toFixed(6)} Å; ânion ${maxDeviationAnion.toFixed(6)} Å.`
            );
        }

        if ([neutral, cation, anion].every(data => data.molecularCharge !== null)) {
            if (cation.molecularCharge !== neutral.molecularCharge + 1 || anion.molecularCharge !== neutral.molecularCharge - 1) {
                throw new Error(`Cargas moleculares incompatíveis com N/N−1/N+1: neutro ${neutral.molecularCharge}, cátion ${cation.molecularCharge}, ânion ${anion.molecularCharge}.`);
            }
        } else {
            const cationDelta = cation.chargeSum - neutral.chargeSum;
            const anionDelta = anion.chargeSum - neutral.chargeSum;
            if (Math.abs(cationDelta - 1) > 0.05 || Math.abs(anionDelta + 1) > 0.05) {
                warnings.push('Não foi possível confirmar com segurança a atribuição N/N−1/N+1 pelas cargas declaradas ou pelas somas Hirshfeld. Verifique os três inputs do ORCA.');
            }
        }
        return {
            warnings,
            geometryProtocol,
            coordinateTolerance,
            geometryRmsd: { cation: rmsdCation, anion: rmsdAnion },
            maximumCoordinateDeviation: { cation: maxDeviationCation, anion: maxDeviationAnion }
        };
    }

    function calculateFukui(neutral, cation, anion) {
        return neutral.coordinates.map((atom, i) => {
            const qNeutral = neutral.hirshfeldCharges[i];
            const qCation = cation.hirshfeldCharges[i];
            const qAnion = anion.hirshfeldCharges[i];
            const fPlus = qNeutral - qAnion;
            const fMinus = qCation - qNeutral;
            return { index: i, element: atom.element, x: atom.x, y: atom.y, z: atom.z, qNeutral, qCation, qAnion, fPlus, fMinus, fZero: (fPlus + fMinus) / 2 };
        });
    }

    function normalizeValue(value, min, max, type) {
        let normalized;
        if (type === 'absolute') normalized = value;
        else if (type === 'zero_to_max') normalized = max > 0 ? value / max : 0;
        else normalized = max === min ? 0.5 : (value - min) / (max - min);
        return Math.max(0, Math.min(1, normalized));
    }

    return { parseOrcaOutput, validateTriplet, calculateFukui, normalizeValue, pairwiseDistanceRmsd, maximumCoordinateDeviation };
});

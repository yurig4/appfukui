const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../fukui-core.js');

function output({ charge = 0, multiplicity = 1, shift = 0, charges = [-0.2, 0.2], complete = true, extraGeometry = false } = {}) {
    const geometry = `
CARTESIAN COORDINATES (ANGSTROEM)
---------------------------------
C  ${shift.toFixed(6)} 0.000000 0.000000
H  ${(1 + shift).toFixed(6)} 0.000000 0.000000
`;
    const hfType = multiplicity > 1 ? 'UHF' : 'RHF';
    return `ORCA contributors: UHF, UKS, unrestricted and RHF methods
 Hartree-Fock type      HFTyp           .... ${hfType}
 Total Charge           Charge          .... ${charge}
 Multiplicity           Mult            .... ${multiplicity}
* xyz ${charge} ${multiplicity}
${extraGeometry ? geometry : ''}${geometry}
HIRSHFELD ANALYSIS
------------------
Total integrated alpha density = 3.0
Total integrated beta density  = 3.0
  ATOM     CHARGE      SPIN
   0 C   ${charges[0]}    0.000000
   1 H   ${charges[1]}    0.000000
  TOTAL   ${charges[0] + charges[1]}    0.000000
${complete ? 'ORCA TERMINATED NORMALLY' : ''}`;
}

test('lê o último par geometria/Hirshfeld, metadados e spin', () => {
    const parsed = core.parseOrcaOutput(output({ charge: 1, multiplicity: 2, charges: [0.6, 0.4], extraGeometry: true }));
    assert.equal(parsed.coordinates.length, 2);
    assert.deepEqual(parsed.hirshfeldCharges, [0.6, 0.4]);
    assert.equal(parsed.molecularCharge, 1);
    assert.equal(parsed.multiplicity, 2);
    assert.equal(parsed.hfType, 'UHF');
    assert.equal(parsed.unrestricted, true);
    assert.equal(parsed.geometryBlockCount, 2);
    assert.doesNotMatch(parsed.warnings.join(' '), /camada aberta/);
});

test('não confunde menções genéricas a UHF/UKS com o formalismo efetivamente usado', () => {
    const parsed = core.parseOrcaOutput(output({ charge: 0, multiplicity: 1 }));
    assert.equal(parsed.hfType, 'RHF');
    assert.equal(parsed.unrestricted, false);
    assert.doesNotMatch(parsed.warnings.join(' '), /camada aberta/);
});

test('rejeita output interrompido', () => {
    assert.throws(() => core.parseOrcaOutput(output({ complete: false })), /TERMINATED NORMALLY/);
});

test('não aceita término normal pertencente a um job anterior', () => {
    const earlier = output();
    const interruptedLater = output({ complete: false, charges: [-0.3, 0.3] });
    assert.throws(() => core.parseOrcaOutput(`${earlier}\n${interruptedLater}`), /TERMINATED NORMALLY/);
});

test('rejeita bloco Hirshfeld incompleto em vez de inserir zero', () => {
    assert.throws(() => core.parseOrcaOutput(output({ charges: [-0.2] })), /cargas/);
});

test('valida estados N, N-1 e N+1 e calcula as equações por cargas', () => {
    const neutral = core.parseOrcaOutput(output({ charge: 0, charges: [-0.2, 0.2] }));
    const cation = core.parseOrcaOutput(output({ charge: 1, multiplicity: 2, charges: [0.4, 0.6] }));
    const anion = core.parseOrcaOutput(output({ charge: -1, multiplicity: 2, charges: [-0.7, -0.3] }));
    assert.doesNotThrow(() => core.validateTriplet(neutral, cation, anion));
    const result = core.calculateFukui(neutral, cation, anion);
    assert.ok(Math.abs(result[0].fPlus - 0.5) < 1e-12);
    assert.ok(Math.abs(result[0].fMinus - 0.6) < 1e-12);
    assert.ok(Math.abs(result[0].fZero - 0.55) < 1e-12);
});

test('rejeita arquivos colocados nos papéis cátion/ânion errados', () => {
    const neutral = core.parseOrcaOutput(output({ charge: 0 }));
    const wrongCation = core.parseOrcaOutput(output({ charge: -1, multiplicity: 2, charges: [-0.7, -0.3] }));
    const wrongAnion = core.parseOrcaOutput(output({ charge: 1, multiplicity: 2, charges: [0.4, 0.6] }));
    assert.throws(() => core.validateTriplet(neutral, wrongCation, wrongAnion), /N\/N−1\/N\+1/);
});

test('normalização nunca altera o valor bruto e trata faixa degenerada', () => {
    assert.equal(core.normalizeValue(-0.2, -0.2, 0.8, 'zero_to_max'), 0);
    assert.equal(core.normalizeValue(-0.2, -0.2, 0.8, 'relative'), 0);
    assert.equal(core.normalizeValue(0.3, 0.3, 0.3, 'relative'), 0.5);
    assert.equal(core.normalizeValue(1.2, 0, 1.2, 'absolute'), 1);
});

test('comparação geométrica é invariante a translação', () => {
    const a = core.parseOrcaOutput(output({ shift: 0 }));
    const b = core.parseOrcaOutput(output({ shift: 10 }));
    assert.ok(core.pairwiseDistanceRmsd(a.coordinates, b.coordinates) < 1e-12);
});

test('protocolo vertical aceita diferenças de até 0,001 Å por coordenada', () => {
    const neutral = core.parseOrcaOutput(output({ charge: 0, shift: 0, charges: [-0.2, 0.2] }));
    const cation = core.parseOrcaOutput(output({ charge: 1, multiplicity: 2, shift: 0.001, charges: [0.4, 0.6] }));
    const anion = core.parseOrcaOutput(output({ charge: -1, multiplicity: 2, shift: -0.001, charges: [-0.7, -0.3] }));
    const validation = core.validateTriplet(neutral, cation, anion, { geometryProtocol: 'vertical', coordinateTolerance: 0.001 });
    assert.ok(validation.maximumCoordinateDeviation.cation <= 0.001 + 1e-12);
    assert.ok(validation.maximumCoordinateDeviation.anion <= 0.001 + 1e-12);
});

test('protocolo vertical bloqueia geometria transladada mesmo quando as distâncias internas são iguais', () => {
    const neutral = core.parseOrcaOutput(output({ charge: 0, shift: 0, charges: [-0.2, 0.2] }));
    const cation = core.parseOrcaOutput(output({ charge: 1, multiplicity: 2, shift: 0.0011, charges: [0.4, 0.6] }));
    const anion = core.parseOrcaOutput(output({ charge: -1, multiplicity: 2, shift: 0, charges: [-0.7, -0.3] }));
    assert.throws(
        () => core.validateTriplet(neutral, cation, anion, { geometryProtocol: 'vertical', coordinateTolerance: 0.001 }),
        /mesma geometria.*0\.0010 Å/
    );
});

test('extrai nome base e dica de estado de diferentes convenções de nomenclatura', () => {
    const a = core.extractMoleculeMeta('03_apymbz_anion.out');
    assert.equal(a.baseName, '03_apymbz');
    assert.equal(a.coreName, 'apymbz');
    assert.equal(a.stateHint, 'anion');

    const b = core.extractMoleculeMeta('BDT_0.out');
    assert.equal(b.baseName, 'BDT');
    assert.equal(b.stateHint, 'neutral');

    const c = core.extractMoleculeMeta('molX_N-1.out');
    assert.equal(c.baseName, 'molX');
    assert.equal(c.stateHint, 'cation');
});

test('agrupa lote com prefixos numéricos por etapa (01_, 02_, 03_) e identifica estados pela carga ORCA', () => {
    const groups = core.groupBatchFiles([
        { name: '03_apymbz_anion.out', text: output({ charge: -1, multiplicity: 2, charges: [-0.7, -0.3] }) },
        { name: '01_apymbz_neutro.out', text: output({ charge: 0, multiplicity: 1, charges: [-0.2, 0.2] }) },
        { name: '02_apymbz_cation.out', text: output({ charge: 1, multiplicity: 2, charges: [0.4, 0.6] }) }
    ]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].name, 'apymbz');
    assert.equal(groups[0].status, 'ready');
    assert.equal(groups[0].fileNames.neutral, '01_apymbz_neutro.out');
    assert.equal(groups[0].fileNames.cation, '02_apymbz_cation.out');
    assert.equal(groups[0].fileNames.anion, '03_apymbz_anion.out');
});

test('agrupa várias moléculas simultaneamente em lote e separa incompletas e inválidas', () => {
    const molB = (opts) => output({ ...opts, shift: 5 });
    const groups = core.groupBatchFiles([
        { name: 'BDT_0.out', text: output({ charge: 0, charges: [-0.2, 0.2] }) },
        { name: 'BDT_cat.out', text: output({ charge: 1, multiplicity: 2, charges: [0.4, 0.6] }) },
        { name: 'BDT_an.out', text: output({ charge: -1, multiplicity: 2, charges: [-0.7, -0.3] }) },
        { name: 'Bz_N.out', text: molB({ charge: 0, charges: [-0.1, 0.1] }) },
        { name: 'Bz_N-1.out', text: molB({ charge: 1, multiplicity: 2, charges: [0.5, 0.5] }) },
        { name: 'Bz_N+1.out', text: molB({ charge: -1, multiplicity: 2, charges: [-0.6, -0.4] }) },
        { name: 'Incompleta_neutro.out', text: output({ charge: 0, shift: 12, charges: [-0.2, 0.2] }) },
        { name: 'Incompleta_cation.out', text: output({ charge: 1, multiplicity: 2, shift: 12, charges: [0.4, 0.6] }) }
    ]);
    assert.equal(groups.length, 3);
    assert.equal(groups[0].name, 'BDT');
    assert.equal(groups[0].status, 'ready');
    assert.equal(groups[1].name, 'Bz');
    assert.equal(groups[1].status, 'ready');
    assert.equal(groups[2].name, 'Incompleta');
    assert.equal(groups[2].status, 'incomplete');
    assert.match(groups[2].error, /Ânion/);
});

test('agrupa arquivos com nomes arbitrários quando compartilham a mesma geometria vertical', () => {
    const groups = core.groupBatchFiles([
        { name: 'jobA.out', text: output({ charge: 1, multiplicity: 2, charges: [0.4, 0.6] }) },
        { name: 'jobB.out', text: output({ charge: -1, multiplicity: 2, charges: [-0.7, -0.3] }) },
        { name: 'jobC.out', text: output({ charge: 0, multiplicity: 1, charges: [-0.2, 0.2] }) }
    ]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].status, 'ready');
    assert.equal(groups[0].fileNames.neutral, 'jobC.out');
    assert.equal(groups[0].fileNames.cation, 'jobA.out');
    assert.equal(groups[0].fileNames.anion, 'jobB.out');
});

test('marca erro quando um trio com mesmo nome viola o protocolo vertical', () => {
    const groups = core.groupBatchFiles([
        { name: 'molX_neutro.out', text: output({ charge: 0, shift: 0, charges: [-0.2, 0.2] }) },
        { name: 'molX_cation.out', text: output({ charge: 1, multiplicity: 2, shift: 0.05, charges: [0.4, 0.6] }) },
        { name: 'molX_anion.out', text: output({ charge: -1, multiplicity: 2, shift: 0, charges: [-0.7, -0.3] }) }
    ]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].name, 'molX');
    assert.equal(groups[0].status, 'error');
    assert.match(groups[0].error, /mesma geometria/);
});

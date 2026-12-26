import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { cli, project } from './tools.mjs'
import manifest from '../component/component.json' with {type:'json'}
import contracts from './fixtures/contracts.json' with {type:'json'}

const profiles = {
  googledrive: ['browse','details','preview','download','export','upload','list','read'],
  googledriveagent: ['find','details','extract']
}

test('The two connections use the reviewed host profiles with independent callers', () => {
  assert.equal(manifest.id, 'google-drive')
  assert.equal(manifest.minAidesVersion, '0.8.3')
  assert.deepEqual(manifest.connectors.map(c => c.id), Object.keys(profiles))
  for (const {id, entry} of manifest.connectors) {
    const source = JSON.parse(readFileSync(new URL('../component/' + entry, import.meta.url)))
    const expected = JSON.parse(readFileSync(join(dirname(cli), '../conformance/drive', id + '.json')))
    assert.deepEqual(source, expected)
    assert.deepEqual(source.operations.map(op => op.id), profiles[id])
    assert.deepEqual(source.connections.map(c => c.id), [id])
    const agent = id === 'googledriveagent'
    if (agent) assert.equal(source.resources, undefined)
    for (const op of source.operations) {
      const caller = agent ? 'agent' : 'view'
      assert.deepEqual(op.availability, [caller])
      assert.equal(op.input.additionalProperties, false)
      if (op.execution.capability === 'service') {
        assert.equal(op.connection, id)
        assert.equal(op.execution.profile.id, id)
        if (agent) assert.deepEqual(op.effects, ['read','outbound'])
      } else {
        assert.equal(agent, false)
        assert.equal(op.execution.capability, 'file')
        assert.equal(op.connection, undefined)
      }
      const cases = contracts.filter(c => c.connector === id && c.operation === op.id)
      assert.ok(cases.some(c => c.caller === caller && c.expect === 'accept'))
      assert.ok(cases.some(c => c.caller === caller && c.expect === 'deny'))
      for (const denied of ['widget','automation','script',agent ? 'view' : 'agent']) {
        assert.ok(cases.some(c => c.caller === denied && c.expect === 'deny'))
      }
    }
  }
})

test('Picker, OAuth and connection fields stay outside both operation contracts', t => {
  const {dir,run} = project(t)
  const cases = []
  for (const [connector, operations] of Object.entries(profiles)) {
    for (const operation of operations) {
      const sample = contracts.find(c => c.connector === connector && c.operation === operation && c.expect === 'accept')
      const {caller,input,output} = sample
      for (const key of ['pickerClientID','picked_file_ids','account','connection','accessToken','scopes']) {
        cases.push({connector,operation,caller,input:{...input,[key]:'unexpected'},expect:'deny'})
        cases.push({connector,operation,caller,input,output:{...output,[key]:'unexpected'},expect:'deny'})
      }
    }
  }
  writeFileSync(join(dir,'denied.json'), JSON.stringify(cases))
  assert.equal(run(['test','component','denied.json']).cases, cases.length)
})

test('Private search and details cover bilingual states without projecting references or excerpts', () => {
  const page = JSON.parse(readFileSync(new URL('../component/views/files.json',import.meta.url)))
  const locales = ['en','zh-Hans'].map(locale =>
    JSON.parse(readFileSync(new URL('../component/locales/'+locale+'.json',import.meta.url))))
  for (const {connector,operation,fields} of page.chat) {
    const samples = contracts.filter(c => c.connector === connector && c.operation === operation)
    const results = samples.filter(c => c.expect === 'accept').map(c => c.output)
    for (const status of ['ok','empty','restricted','rateLimited','unavailable']) {
      assert.ok(results.some(result => result.status === status))
    }
    for (const messages of locales) {
      assert.ok(messages[page.emptyState.slice('@l10n:'.length)])
      for (const path of fields) assert.ok(messages['field.'+path.split('.').at(-1)])
      for (const {status,items} of results) {
        assert.ok(messages['ui.status.'+status])
        if (!['ok','partial'].includes(status)) assert.deepEqual(items,[])
        for (const item of items) {
          assert.ok(messages['ui.type.'+item.type])
          const visible = fields.filter(path => path.startsWith('items.')).map(path => item[path.slice(6)])
          assert.deepEqual(visible,[item.title,item.type])
        }
      }
    }
    for (const key of ['path','thumbnailLink','text']) {
      assert.ok(samples.some(c => c.expect === 'deny' && c.output?.items?.some(item => key in item)))
    }
  }
})

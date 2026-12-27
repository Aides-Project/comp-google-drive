import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { project } from './tools.mjs'
import manifest from '../component/component.json' with {type:'json'}
import page from '../component/views/files.json' with {type:'json'}
import preview from './fixtures/preview.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}

const flatten = nodes => nodes.flatMap(node => [node, ...flatten(node.children ?? [])])
const layout = flatten(page.layout)
const action = id => page.actions.find(a => a.id === id)
const buttons = source => flatten(layout.find(n => n.type === 'list' && n.source === source).children)
  .filter(n => n.type === 'button').map(n => n.action)

test('The View has one human binding and only reads listings automatically', () => {
  assert.equal(manifest.views.length, 1)
  assert.deepEqual(manifest.views[0].requires, ['connector:googledrive'])
  assert.equal(manifest.widgets, undefined)
  assert.equal(manifest.skills, undefined)
  assert.equal(page.presentationVersion, 4)
  assert.ok(layout.some(node => node.type === 'binding'))
  assert.deepEqual(page.dataSources.map(s => [s.id,s.operation,s.input]), [
    ['browse','browse',{folder:'$state.folder',query:'$state.query',offset:'$state.offset'}],
    ['list','list',{offset:'$state.localOffset',limit:50}]
  ])
  assert.deepEqual(page.state, {folder:'', query:'', offset:0, localOffset:0, page:1})
  assert.deepEqual(layout.filter(n => n.id).map(n => n.id), ['query','page','uploads'])
  assert.ok(layout.every(node => !node.reference && !node.documents))
  const {chat, ...interactive} = page
  assert.equal(JSON.stringify(interactive).includes('googledriveagent'), false)
  assert.deepEqual(chat, ['find','details'].map(operation => ({
    mode:'temporary', connector:'googledriveagent', operation,
    layout:'list', fields:['status','items.title','items.type']
  })))
})

test('A row pins the root, level, object and observed version even for duplicate titles', () => {
  const [ordinary,doc,folder] = preview.browse.items
  assert.equal(ordinary.title, doc.title)
  assert.notEqual(ordinary.id, doc.id)
  assert.notEqual(ordinary.version, doc.version)
  assert.equal(ordinary.downloadable, true)
  assert.deepEqual(ordinary.exportFormats, [])
  assert.equal(doc.downloadable, false)
  assert.deepEqual(doc.exportFormats, ['pdf','docx'])
  assert.equal(doc.size, undefined)
  assert.equal(folder.type, 'folder')
  const row = {resource:'$data.browse.resource',folder:'$data.browse.folder',id:'$row.id',version:'$row.version'}
  const save = {...row,name:'$row.title',directory:'$data.list.directory'}
  assert.deepEqual(action('details').input,row)
  assert.deepEqual(action('preview').input,{...row,page:'$state.page'})
  assert.deepEqual(action('download').input,save)
  const formats = ['pdf','docx','xlsx','pptx']
  assert.deepEqual(buttons('browse'), ['details','preview','download',...formats.map(f => 'export'+f)])
  for (const format of formats) {
    const entry = action('export'+format)
    assert.equal(entry.operation, 'export')
    assert.deepEqual(entry.input, {...save,format})
  }
  for (const node of layout.filter(n => n.type === 'result')) {
    assert.ok(node.fields.every(k => !['handle','directory','preview','transfer'].includes(k)))
  }
})

test('Uploading uses only a checked host handle and current folder revision', () => {
  assert.deepEqual(buttons('list'), ['read','upload'])
  assert.deepEqual(action('read').input, {handle:'$row.handle'})
  assert.deepEqual(action('upload').input, {
    resource:'$data.browse.resource',folder:'$data.browse.folder',folderVersion:'$data.browse.version',
    handle:'$result.handle',name:'$result.name',digest:'$result.digest'
  })
  for (const {id, operation} of page.actions) {
    const results = layout.filter(n => n.type === 'result' && n.action === id)
    assert.ok(results.length > 0)
    if (['upload','export','download'].includes(operation)) {
      assert.ok(results.some(n => page.layout.includes(n) && n.fields.includes('status') && n.fields.includes('digest')))
    }
  }
})

test('Binding descriptions distinguish file access from private, local Agent tasks before sign-in', () => {
  for (const [kind, entries] of [['connector', manifest.connectors], ['view', manifest.views]]) {
    for (const {id, description} of entries) {
      const key = kind + '.' + id + '.description'
      // The native binding editor only displays a localized description when the manifest has one.
      assert.ok(description)
      assert.equal(en[key], description)
      assert.match(zh[key], /\p{Script=Han}/u)
    }
  }
  for (const [messages, restrictions] of [[en, [/read-only/, /private turn/, /local model/]], [zh, [/只读/, /私密回合/, /本地模型/]]]) {
    for (const restriction of restrictions) {
      assert.match(messages['connector.googledriveagent.description'], restriction)
      assert.match(messages.agent, restriction)
    }
    assert.notEqual(messages['connector.googledrive.description'], messages['connector.googledriveagent.description'])
  }
  for (const key of ['scope','states','agent','conflict','save.help','upload.help']) {
    assert.ok(layout.some(n => n.text === '@l10n:'+key))
  }
})

test('Translated messages cover visible states, missing translations remain optional', t => {
  const {dir, run} = project(t)
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  for (const key of ['status.ok','status.empty','status.partial','status.restricted','status.rateLimited',
    'status.unavailable','status.verified','status.pending','status.unknown','type.file','type.folder',
    'kind.external','kind.managed','kind.staged','kind.directory','downloadable.true','downloadable.false']) {
    assert.ok(en['ui.'+key] && zh['ui.'+key])
  }
  writeFileSync(join(dir,'component/locales/fr.json'), JSON.stringify({'view.files.name':'Fichiers autorisés'}))
  const {coverage} = run(['locales']).locales
  for (const language of ['en','zh-Hans']) assert.deepEqual(coverage[language].missing, [])
  assert.equal(coverage.fr.translated, 1)
  assert.ok(coverage.fr.missing.includes('scope'))
  assert.ok(coverage.fr.missing.includes('connector.googledriveagent.description'))
  const {scope, ...withoutScope} = en
  writeFileSync(join(dir,'component/locales/en.json'), JSON.stringify(withoutScope))
  assert.equal(run(['package'],1).ok,false)
})

test('The ZIP has six runtime files and requires both host operations and the Drive client protocol', t => {
  const {dir,run} = project(t)
  const info = run(['inspect'])
  assert.deepEqual(info.hostRequirements,{service:1,file:1,driveView:1,chatSummary:1})
  assert.deepEqual(info.chatPages,['views/files.json'])
  assert.equal(info.hostOperations.length,11)
  assert.deepEqual(run(['validate']).files.sort(), [
    'component.json','connectors/googledrive.json','connectors/googledriveagent.json',
    'locales/en.json','locales/zh-Hans.json','views/files.json'
  ])
  const contracts = run(['test','component','test/fixtures/contracts.json'])
  assert.ok(contracts.cases >= 115)
  const archive = join('dist',run(['package']).filename)
  assert.equal(run(['verify', archive, archive+'.sha256']).sha256,contracts.sha256)
  writeFileSync(join(dir,archive+'.sha256'), '0'.repeat(64))
  assert.equal(run(['verify', archive, archive+'.sha256'],1).code, 'digest')
})

test('Reject old hosts, caller or origin substitutions, broadened access and private data sources', t => {
  const {dir,run} = project(t)
  const reject = (file, change) => {
    const path = join(dir,'component',file)
    const bytes = readFileSync(path)
    const value = JSON.parse(bytes)
    change(value)
    writeFileSync(path, JSON.stringify(value))
    assert.equal(run(['package'],1).ok,false)
    writeFileSync(path, bytes)
  }
  reject('component.json', m => m.minAidesVersion = '0.8.2')
  reject('component.json', m => m.minAidesVersion = '0.8.5')
  reject('views/files.json', p => p.chat[0].mode = 'summary')
  reject('views/files.json', p => p.chat[1].connector = 'googledrive')
  reject('views/files.json', p => p.chat[1].action = 'download')
  reject('views/files.json', p => p.chat[0].fields.push('items.text'))
  reject('views/files.json', p => p.chat[1].fields.push('items.path'))
  reject('views/files.json', p => p.chat[1].target = 'files')
  reject('component.json', m => m.views[0].requires = ['connector:googledriveagent'])
  reject('connectors/googledrive.json', c => c.operations[0].availability.push('agent'))
  reject('connectors/googledrive.json', c => c.operations[0].input.properties.path = {type:'string'})
  reject('connectors/googledrive.json', c => c.operations.find(op => op.id === 'export').input.properties.format.enum.push('html'))
  reject('connectors/googledriveagent.json', c => c.operations[0].availability.push('view'))
  reject('connectors/googledriveagent.json', c => c.connections[0].origin = 'https://www.googleapis.com')
  reject('connectors/googledriveagent.json', c => c.operations[0].execution.profile.id = 'googledrive')
  reject('connectors/googledriveagent.json', c => c.operations[2].execution.action = 'create')
  reject('connectors/googledriveagent.json', c => c.operations[2].effects = ['create','outbound'])
  reject('connectors/googledriveagent.json', c => c.resources = [{id:'folder',type:'directory'}])
  reject('connectors/googledriveagent.json', c => c.operations[0].output.properties.items.items.properties.fileId = {type:'string'})
  reject('connectors/googledrive.json', c => c.operations[0].input.properties.pickerClientID = {type:'string'})
  reject('connectors/googledrive.json', c => c.operations[0].execution.profile.id = 'googledriveagent')
  reject('views/files.json', p => p.dataSources[0].operation = 'extract')
  reject('views/files.json', p => delete p.actions[0].input.version)
})

import React, { useRef, useState } from 'react';
import { Button, Select, Space, message } from 'antd';
import {
  AlertTriangle, ArrowRight, CheckCircle2, Download, FileSpreadsheet, Plus, RefreshCw, UploadCloud, X,
} from 'lucide-react';
import { Panel, type Mapping, type Point, type Sheet } from './model';
import {
  download, downloadFormats, editableFields, entryRow, lockedFields, parseUpload, types, type Entry, type UploadResult,
} from './pointsShared';
import { formatLabel, isSupported, readSpreadsheet, uploadAccept, type DownloadFormat } from './spreadsheet';
import './upload.css';

interface UploadPanelProps {
  sheet: Sheet;
  entries: Entry[];
  library: Point[];
  close: () => void;
  pick: () => void;
  save: (rows: Mapping[]) => void;
}

const fmtSize = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

export default function UploadPanel({ sheet, entries, library, close, pick, save }: UploadPanelProps) {
  const [notice, toast] = message.useMessage();
  const [downloaded, setDownloaded] = useState(false);
  const [format, setFormat] = useState<DownloadFormat>('xlsx');
  const [file, setFile] = useState<File>();
  const [result, setResult] = useState<UploadResult>();
  const [dragging, setDragging] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const empty = entries.length === 0;
  const valid = !!result && result.errors.length === 0 && result.changes.length > 0;

  function handleDownload() {
    if (empty) return notice.warning('请先选择测点');
    download(sheet.name, entries.map(entryRow), format);
    setDownloaded(true);
  }

  async function accept(f?: File) {
    if (!f) return;
    if (empty) return notice.warning('请先选择测点');
    if (inputRef.current) inputRef.current.value = '';
    if (!isSupported(f.name)) return notice.error(`仅支持 ${formatLabel} 格式的表格文件`);
    try {
      const grid = await readSpreadsheet(f);
      setFile(f);
      setResult(parseUpload(grid, sheet, library));
    } catch {
      notice.error('文件无法读取，请确认文件未损坏、未加密');
    }
  }

  function clearFile() {
    setFile(undefined);
    setResult(undefined);
    if (inputRef.current) inputRef.current.value = '';
  }

  const typeCount = types.map(t => ({ t, n: entries.filter(e => e.signal.type === t).length }));

  return (
    <Panel
      title="上传建点"
      close={close}
      width={920}
      footer={
        <div className="iou-footer">
          <span className="iou-footer-hint">
            {!result ? '上传文件后将先校验并预览变更，确认后才会写入点表'
              : result.errors.length ? `有 ${result.errors.length} 行未通过校验，请修正后重新上传`
              : result.changes.length ? `将更新 ${result.changes.length} 个测点的映射字段`
              : '文件与当前点表一致，无需更新'}
          </span>
          <Space>
            <Button onClick={close}>取消</Button>
            <Button type="primary" disabled={!valid} onClick={() => result && save(result.rows)}>
              确认更新{valid ? `（${result!.changes.length}）` : ''}
            </Button>
          </Space>
        </div>
      }
    >
      {toast}
      <div className="iou">
        <section className="iou-card">
          <header className="iou-card-head">
            <span className="iou-card-index">01</span>
            <div>
              <h4>下载并编辑点表</h4>
              <p>导出「{sheet.name}」中已选择的全部测点，在下载的表格中修改映射参数</p>
            </div>
          </header>
          {empty ? (
            <div className="iou-empty">
              <AlertTriangle size={18} />
              <div>
                <b>请先选择测点</b>
                <span>当前点表还没有任何测点，无法下载点表。</span>
              </div>
              <Button type="primary" ghost icon={<Plus size={14} />} onClick={pick}>去选择测点</Button>
            </div>
          ) : (
            <div className="iou-download">
              <div className="iou-stat">
                <strong>{entries.length}</strong>
                <span>已选测点</span>
              </div>
              <div className="iou-type-bars">
                {typeCount.map(({ t, n }) => (
                  <span key={t} className="iou-type-chip"><i data-type={t} />{t}<b>{n}</b></span>
                ))}
              </div>
              <Space size={8}>
                <Select aria-label="下载格式" value={format} options={downloadFormats} style={{ width: 132 }}
                  onChange={v => { setFormat(v); setDownloaded(false); }} />
                <Button
                  type={downloaded ? 'default' : 'primary'}
                  icon={downloaded ? <RefreshCw size={14} /> : <Download size={14} />}
                  onClick={handleDownload}
                >
                  {downloaded ? '重新下载' : '下载点表'}
                </Button>
              </Space>
            </div>
          )}
          {!empty && (
            <ul className="iou-notes">
              <li>
                仅可修改<strong>{editableFields.map(f => f.label).join('、')}</strong>；{lockedFields.join('、')}不可修改
              </li>
              <li>不在当前点表中的测点行将被拒绝，<b>禁止自行添加测点</b></li>
              <li>文件中删除的测点行不会被移除，保持原映射不变</li>
              <li>请保持原表头，勿增删列；Excel 文件仅读取第一个工作表</li>
            </ul>
          )}
        </section>

        <section className={`iou-card${empty ? ' is-disabled' : ''}`}>
          <header className="iou-card-head">
            <span className="iou-card-index">02</span>
            <div>
              <h4>上传并校验</h4>
              <p>上传后自动比对，先预览变更，确认无误再写入点表</p>
            </div>
          </header>

          {!file ? (
            <label
              className={`iou-drop${dragging ? ' is-drag' : ''}`}
              onDragOver={e => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); accept(e.dataTransfer.files?.[0]); }}
            >
              <input
                ref={inputRef}
                type="file"
                accept={uploadAccept}
                aria-label="选择表格文件"
                disabled={empty}
                onChange={e => accept(e.target.files?.[0])}
              />
              <span className="iou-drop-icon"><UploadCloud size={26} /></span>
              <b>拖拽表格文件到此处，或 <em>点击选择</em></b>
              <small>支持 {formatLabel} 格式，请使用由本点表下载并编辑后的文件</small>
            </label>
          ) : (
            <div className="iou-result">
              <div className="iou-file">
                <FileSpreadsheet size={20} />
                <div className="iou-file-meta">
                  <b title={file.name}>{file.name}</b>
                  <small>{fmtSize(file.size)} · {result?.total ?? 0} 行数据</small>
                </div>
                <Button size="small" icon={<RefreshCw size={13} />} onClick={() => inputRef.current?.click()}>重新选择</Button>
                <Button size="small" type="text" aria-label="移除文件" icon={<X size={14} />} onClick={clearFile} />
                <input
                  ref={inputRef}
                  type="file"
                  accept={uploadAccept}
                  hidden
                  onChange={e => accept(e.target.files?.[0])}
                />
              </div>

              {result ? (
                <>
                  <div className="iou-summary">
                    <span className="iou-pill is-change"><b>{result.changes.length}</b>变更</span>
                    <span className="iou-pill"><b>{result.unchanged}</b>未变更</span>
                    <span className="iou-pill"><b>{result.missing}</b>未包含</span>
                    <span className={`iou-pill${result.errors.length ? ' is-error' : ' is-ok'}`}>
                      <b>{result.errors.length}</b>{result.errors.length ? '错误' : '校验通过'}
                    </span>
                  </div>

                  {result.errors.length ? (
                    <div className="iou-errors" role="alert">
                      <div className="iou-errors-head"><AlertTriangle size={15} />以下行未通过校验，本次不会写入任何数据</div>
                      <ul>
                        {result.errors.map(e => (
                          <li key={`${e.line}-${e.point}`}>
                            <span className="iou-line">第 {e.line} 行</span>
                            <code>{e.point}</code>
                            <span>{e.message}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {result.changes.length ? (
                    <div className="iou-diff">
                      <div className="iou-diff-head">
                        <b>变更预览</b>
                        <label className="iou-toggle">
                          <input type="checkbox" checked={onlyChanged} onChange={e => setOnlyChanged(e.target.checked)} />
                          仅看变更字段
                        </label>
                      </div>
                      <div className="iou-diff-list">
                        {result.changes.map(c => {
                          const old = sheet.rows.find(r => r.point === c.point)!;
                          const items = onlyChanged
                            ? c.diffs
                            : editableFields.map(f => c.diffs.find(d => d.label === f.label) ?? { label: f.label, from: old[f.key], to: old[f.key] });
                          return (
                            <div key={c.point} className="iou-diff-row">
                              <div className="iou-diff-point">
                                <code>{c.point}</code>
                                <span>{c.name}<i data-type={c.type}>{c.type}</i></span>
                              </div>
                              <div className="iou-diff-fields">
                                {items.map(d => {
                                  const changed = String(d.from) !== String(d.to);
                                  return (
                                    <span key={d.label} className={`iou-field${changed ? ' is-changed' : ''}`}>
                                      <em>{d.label}</em>
                                      {changed ? <><s>{d.from}</s><ArrowRight size={12} /><b>{d.to}</b></> : <b>{d.to}</b>}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : !result.errors.length ? (
                    <div className="iou-same"><CheckCircle2 size={16} />文件内容与当前点表一致，没有需要更新的字段</div>
                  ) : null}
                </>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </Panel>
  );
}

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Info,
  KeyRound,
  LockKeyhole,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import type {
  PrivilegeLevel,
  SecurityRole,
  SecurityRoleAddition,
  SecurityRoleEdit,
  SolutionEdits,
  SolutionPackage,
} from '../types'
import { effectiveSecurityRoles } from '../lib/package'
import { PRIVILEGE_LEVELS, PRIVILEGE_LEVEL_LABELS } from '../lib/constants'
import { cx } from '../lib/format'
import { Badge, Button, EmptyState, Field, IconButton, Modal, SearchInput, SectionCard, Toggle } from './ui'
import { ConfirmDialog } from './Dialogs'

function createRoleId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16)
    const digit = char === 'x' ? value : (value & 0x3) | 0x8
    return digit.toString(16)
  })
}

function privilegeKey(privileges: Array<{ name: string; level: string }>): string {
  return privileges
    .map((privilege) => `${privilege.name.trim().toLowerCase()}:${privilege.level}`)
    .sort()
    .join('|')
}

export function SecurityRolesTab({
  pkg,
  edits,
  onUpdateRole,
  onAddRole,
  onRemoveRole,
  onRestoreRole,
  onResetRoles,
}: {
  pkg: SolutionPackage
  edits: SolutionEdits
  onUpdateRole: (roleId: string, role: SecurityRoleEdit) => void
  onAddRole: (role: SecurityRoleAddition) => void
  onRemoveRole: (roleId: string) => void
  onRestoreRole: (roleId: string) => void
  onResetRoles: () => void
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [roleSearch, setRoleSearch] = useState('')
  const [privilegeSearch, setPrivilegeSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState<'all' | PrivilegeLevel>('all')
  const [addOpen, setAddOpen] = useState(false)
  const [newRoleName, setNewRoleName] = useState('')
  const [cloneFrom, setCloneFrom] = useState('')
  const [removeTarget, setRemoveTarget] = useState<SecurityRole | null>(null)
  const [newPrivilege, setNewPrivilege] = useState('')
  const [newPrivilegeLevel, setNewPrivilegeLevel] = useState<PrivilegeLevel>('Basic')
  const [privilegeError, setPrivilegeError] = useState('')

  const removals = useMemo(() => new Set(edits.roleRemovals ?? []), [edits.roleRemovals])
  const roleEdits = useMemo(() => edits.roleEdits ?? {}, [edits.roleEdits])
  const additions = useMemo(() => edits.roleAdditions ?? [], [edits.roleAdditions])

  const effectiveRoles = useMemo(() => effectiveSecurityRoles(pkg, edits), [pkg, edits])
  const removedRoles = useMemo(
    () =>
      pkg.securityRoles
        .filter((role) => removals.has(role.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [pkg.securityRoles, removals],
  )

  const modifiedIds = useMemo(() => {
    const ids = new Set<string>(Object.keys(roleEdits))
    for (const addition of additions) ids.add(addition.id)
    for (const id of removals) ids.add(id)
    return ids
  }, [roleEdits, additions, removals])

  const selected =
    effectiveRoles.find((role) => role.id === selectedId) ?? effectiveRoles[0] ?? null

  const resetPrivilegeFilters = () => {
    setPrivilegeSearch('')
    setLevelFilter('all')
    setNewPrivilege('')
    setNewPrivilegeLevel('Basic')
    setPrivilegeError('')
  }

  const selectRole = (roleId: string) => {
    setSelectedId(roleId)
    resetPrivilegeFilters()
  }

  const visibleRoles = useMemo(() => {
    const query = roleSearch.trim().toLowerCase()
    return [...effectiveRoles]
      .sort((a, b) => a.name.localeCompare(b.name))
      .filter(
        (role) =>
          !query ||
          role.name.toLowerCase().includes(query) ||
          role.id.toLowerCase().includes(query),
      )
  }, [effectiveRoles, roleSearch])

  const allPrivilegeNames = useMemo(() => {
    const names = new Set<string>()
    for (const role of [...pkg.securityRoles, ...additions]) {
      for (const privilege of role.privileges) names.add(privilege.name)
    }
    return [...names].sort()
  }, [pkg.securityRoles, additions])

  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>()
    for (const role of effectiveRoles) {
      const name = role.name.trim().toLowerCase()
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([name]) => name))
  }, [effectiveRoles])

  const modifiedCount = modifiedIds.size
  const isAddition = selected ? additions.some((role) => role.id === selected.id) : false
  const selectedModified =
    selected && !isAddition ? modifiedIds.has(selected.id) : false
  const selectedHasDuplicateName = selected
    ? duplicateNames.has(selected.name.trim().toLowerCase())
    : false

  const commitRole = (patch: Partial<SecurityRoleEdit>) => {
    if (!selected) return
    onUpdateRole(selected.id, {
      name: selected.name,
      isCustomizable: selected.isCustomizable,
      privileges: selected.privileges,
      ...patch,
    })
  }

  const setPrivilegeLevel = (name: string, level: PrivilegeLevel) => {
    if (!selected) return
    commitRole({
      privileges: selected.privileges.map((privilege) =>
        privilege.name === name ? { ...privilege, level } : privilege,
      ),
    })
  }

  const removePrivilege = (name: string) => {
    if (!selected) return
    commitRole({
      privileges: selected.privileges.filter((privilege) => privilege.name !== name),
    })
  }

  const setAllLevels = (level: PrivilegeLevel) => {
    if (!selected) return
    commitRole({
      privileges: selected.privileges.map((privilege) => ({ ...privilege, level })),
    })
  }

  const addPrivilege = () => {
    if (!selected) return
    const name = newPrivilege.trim()
    if (!name) {
      setPrivilegeError('Enter a Dataverse privilege name, for example prvReadAccount.')
      return
    }
    if (selected.privileges.some((privilege) => privilege.name.toLowerCase() === name.toLowerCase())) {
      setPrivilegeError('That privilege is already in this role.')
      return
    }
    commitRole({
      privileges: [...selected.privileges, { name, level: newPrivilegeLevel }],
    })
    setNewPrivilege('')
    setPrivilegeError('')
  }

  const filteredPrivileges = useMemo(() => {
    if (!selected) return []
    const query = privilegeSearch.trim().toLowerCase()
    return selected.privileges
      .filter((privilege) => levelFilter === 'all' || privilege.level === levelFilter)
      .filter(
        (privilege) =>
          !query ||
          privilege.name.toLowerCase().includes(query) ||
          privilege.level.toLowerCase().includes(query) ||
          (PRIVILEGE_LEVEL_LABELS[privilege.level] ?? '').toLowerCase().includes(query),
      )
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [selected, privilegeSearch, levelFilter])

  const levelCounts = useMemo(() => {
    const counts: Record<PrivilegeLevel, number> = { Basic: 0, Local: 0, Deep: 0, Global: 0 }
    for (const privilege of selected?.privileges ?? []) counts[privilege.level] += 1
    return counts
  }, [selected])

  const newRoleNameTaken = effectiveRoles.some(
    (role) => role.name.trim().toLowerCase() === newRoleName.trim().toLowerCase(),
  )

  const submitNewRole = () => {
    const name = newRoleName.trim()
    if (!name || newRoleNameTaken) return
    const source = effectiveRoles.find((role) => role.id === cloneFrom)
    const addition: SecurityRoleAddition = {
      id: createRoleId(),
      name,
      isCustomizable: true,
      privileges: source
        ? source.privileges.map((privilege) => ({ ...privilege }))
        : [],
    }
    onAddRole(addition)
    selectRole(addition.id)
    setAddOpen(false)
    setNewRoleName('')
    setCloneFrom('')
  }

  const openAddDialog = () => {
    setNewRoleName('')
    setCloneFrom('')
    setAddOpen(true)
  }

  const changedPrivilegeCount = selected
    ? privilegeKey(selected.privileges) !==
      privilegeKey(pkg.securityRoles.find((role) => role.id === selected.id)?.privileges ?? [])
    : false

  return (
    <div className="tab-stack">
      <div className="tab-heading">
        <div>
          <h1>Security roles</h1>
          <p>
            Rename roles, change their customizable flag and edit privilege depths. Roles are read from{' '}
            <code>customizations.xml</code> or <code>Roles/*.xml</code> sidecar files and written back only
            when you download the rebuilt ZIP.
          </p>
        </div>
        <div className="heading-actions">
          {modifiedCount > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              icon={<RotateCcw size={14} />}
              onClick={onResetRoles}
            >
              Reset role changes
            </Button>
          ) : null}
          <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={openAddDialog}>
            Add role
          </Button>
        </div>
      </div>

      <div className="env-summary">
        <div className="env-summary-item">
          <Shield size={17} />
          <span>
            <strong>{effectiveRoles.length}</strong> active roles
          </span>
        </div>
        <div className="env-summary-item">
          <ShieldCheck size={17} />
          <span>
            <strong>{additions.length}</strong> added
          </span>
        </div>
        <div className="env-summary-item">
          <KeyRound size={17} />
          <span>
            <strong>{selected?.privileges.length ?? 0}</strong> privileges in selection
          </span>
        </div>
        <div className="env-summary-item">
          <RotateCcw size={17} />
          <span>
            <strong>{modifiedCount}</strong> changed
          </span>
        </div>
        {removedRoles.length > 0 ? (
          <div className="env-summary-item">
            <Trash2 size={17} />
            <span>
              <strong>{removedRoles.length}</strong> removed
            </span>
          </div>
        ) : null}
      </div>

      <div className="roles-layout">
        <aside className="role-list-panel">
          <div className="role-list-tools">
            <SearchInput
              value={roleSearch}
              onChange={setRoleSearch}
              placeholder="Search roles…"
              ariaLabel="Search security roles"
            />
          </div>
          <div className="role-list-scroll">
            {visibleRoles.length === 0 ? (
              <div className="role-list-empty">
                {effectiveRoles.length === 0 ? 'No security roles in this package.' : 'No roles match.'}
              </div>
            ) : (
              visibleRoles.map((role) => {
                const roleIsAddition = additions.some((addition) => addition.id === role.id)
                const roleModified = modifiedIds.has(role.id)
                return (
                  <button
                    key={role.id}
                    type="button"
                    className={cx(
                      'role-item',
                      selected?.id === role.id && 'is-active',
                      roleModified && 'is-modified',
                    )}
                    onClick={() => selectRole(role.id)}
                  >
                    <span className="role-item-icon">
                      <Shield size={17} />
                    </span>
                    <span className="role-item-copy">
                      <strong>{role.name || 'Untitled role'}</strong>
                      <span>
                        {role.privileges.length} privilege{role.privileges.length === 1 ? '' : 's'}
                        {roleIsAddition ? ' · new' : role.sidecar ? ' · Roles file' : ' · customizations'}
                      </span>
                    </span>
                    {roleModified ? <span className="role-item-dot" /> : null}
                  </button>
                )
              })
            )}
          </div>
          <div className="role-list-foot">
            {effectiveRoles.length} role{effectiveRoles.length === 1 ? '' : 's'} in package
          </div>
        </aside>

        <div className="role-detail">
          {!selected ? (
            <SectionCard
              title={removedRoles.length > 0 ? 'No active roles' : 'No security roles'}
              description={
                removedRoles.length > 0
                  ? 'Every role in this package is marked for removal. Restore one below or add a new role.'
                  : 'This package does not contain security roles.'
              }
              icon={<Shield size={18} />}
            >
              <EmptyState
                icon={<Shield size={24} />}
                title={removedRoles.length > 0 ? 'All roles removed' : 'Add the first role'}
                description={
                  removedRoles.length > 0
                    ? 'Restore a role from the removed list to keep it, or create a new role from scratch.'
                    : 'Create a role, then choose the privileges and access depths it should grant.'
                }
                action={
                  <Button variant="primary" icon={<Plus size={15} />} onClick={openAddDialog}>
                    Add security role
                  </Button>
                }
              />
            </SectionCard>
          ) : (
            <>
              <div className="role-detail-head">
                <div className="role-detail-identity">
                  <span className="role-detail-icon">
                    <Shield size={24} />
                  </span>
                  <div>
                    <div className="role-detail-name-row">
                      <h2>{selected.name || 'Untitled role'}</h2>
                      {isAddition ? <Badge tone="success">New</Badge> : null}
                      {selectedModified ? <Badge tone="info">Edited</Badge> : null}
                      {selectedHasDuplicateName ? <Badge tone="danger">Duplicate name</Badge> : null}
                    </div>
                    <code>{selected.id}</code>
                  </div>
                </div>
                <div className="role-detail-actions">
                  <Badge tone={selected.sidecar ? 'violet' : 'neutral'}>
                    {selected.sidecar ? 'Roles/*.xml sidecar' : 'customizations.xml'}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={14} />}
                    onClick={() => setRemoveTarget(selected)}
                  >
                    Remove
                  </Button>
                </div>
              </div>

              <SectionCard
                title="Role details"
                description="The role GUID stays stable. Renaming only changes the display name used in Dataverse."
                icon={<Users size={18} />}
              >
                <div className="role-detail-grid">
                  <Field
                    label="Role name"
                    htmlFor="role-name"
                    error={
                      selectedHasDuplicateName
                        ? 'Another role in this package has the same name.'
                        : undefined
                    }
                    hint="Names must be unique inside the target environment."
                  >
                    <input
                      id="role-name"
                      className="text-input"
                      value={selected.name}
                      onChange={(event) => commitRole({ name: event.target.value })}
                      placeholder="Role name"
                    />
                  </Field>
                  <div className="role-toggle-cell">
                    <Toggle
                      checked={selected.isCustomizable}
                      onChange={(next) => commitRole({ isCustomizable: next })}
                      label="Customizable"
                      description="Allow this role to be customised in the target environment."
                    />
                  </div>
                </div>
              </SectionCard>

              <SectionCard
                title={
                  <>
                    Privileges <Badge tone="neutral">{selected.privileges.length}</Badge>
                  </>
                }
                description="Each privilege grants one operation at a specific access depth. Edit existing rows or add another Dataverse privilege."
                icon={<LockKeyhole size={18} />}
                actions={
                  selected.privileges.length > 0 ? (
                    <div className="role-bulk-actions">
                      <Button size="sm" variant="ghost" onClick={() => setAllLevels('Global')}>
                        All Global
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => commitRole({ privileges: [] })}
                      >
                        Clear all
                      </Button>
                    </div>
                  ) : undefined
                }
                bodyClassName="no-pad"
              >
                <div className="role-level-strip">
                  {PRIVILEGE_LEVELS.map((level) => (
                    <span key={level} className={cx('role-level-pill', `is-${level.toLowerCase()}`)}>
                      <strong>{levelCounts[level]}</strong>
                      {level}
                    </span>
                  ))}
                  {changedPrivilegeCount ? (
                    <span className="role-level-changed">
                      <Check size={13} /> Privilege set changed
                    </span>
                  ) : null}
                </div>

                <div className="role-privilege-toolbar">
                  <SearchInput
                    value={privilegeSearch}
                    onChange={setPrivilegeSearch}
                    placeholder="Search privileges…"
                    ariaLabel="Search privileges"
                  />
                  <select
                    className="select-input"
                    value={levelFilter}
                    onChange={(event) =>
                      setLevelFilter(event.target.value as 'all' | PrivilegeLevel)
                    }
                    aria-label="Filter by privilege access level"
                  >
                    <option value="all">All levels</option>
                    {PRIVILEGE_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level} — {PRIVILEGE_LEVEL_LABELS[level]}
                      </option>
                    ))}
                  </select>
                </div>

                <form
                  className="role-privilege-add"
                  onSubmit={(event) => {
                    event.preventDefault()
                    addPrivilege()
                  }}
                >
                  <div className="role-privilege-add-name">
                    <input
                      className="text-input mono"
                      list="role-privilege-names"
                      value={newPrivilege}
                      onChange={(event) => {
                        setNewPrivilege(event.target.value)
                        setPrivilegeError('')
                      }}
                      placeholder="prvReadAccount"
                      aria-label="Privilege name"
                    />
                    <datalist id="role-privilege-names">
                      {allPrivilegeNames.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                    {privilegeError ? <span className="field-error">{privilegeError}</span> : null}
                  </div>
                  <select
                    className="select-input"
                    value={newPrivilegeLevel}
                    onChange={(event) => setNewPrivilegeLevel(event.target.value as PrivilegeLevel)}
                    aria-label="New privilege access level"
                  >
                    {PRIVILEGE_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level} — {PRIVILEGE_LEVEL_LABELS[level]}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" variant="primary" size="sm" icon={<Plus size={14} />}>
                    Add privilege
                  </Button>
                </form>

                {selected.privileges.length === 0 ? (
                  <EmptyState
                    icon={<KeyRound size={22} />}
                    title="No privileges yet"
                    description="Add a Dataverse privilege name and access depth. Names usually start with prv, for example prvReadAccount."
                  />
                ) : filteredPrivileges.length === 0 ? (
                  <EmptyState
                    icon={<KeyRound size={22} />}
                    title="No privileges match"
                    description="Clear the search or access-level filter to see the role's privileges."
                    action={
                      <Button
                        size="sm"
                        onClick={() => {
                          setPrivilegeSearch('')
                          setLevelFilter('all')
                        }}
                      >
                        Clear filters
                      </Button>
                    }
                  />
                ) : (
                  <div className="table-wrap">
                    <table className="data-table role-privilege-table">
                      <thead>
                        <tr>
                          <th>Privilege</th>
                          <th>Access level</th>
                          <th>Depth meaning</th>
                          <th aria-label="Actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPrivileges.map((privilege) => (
                          <tr key={privilege.name}>
                            <td>
                              <code className="role-privilege-name">{privilege.name}</code>
                            </td>
                            <td>
                              <select
                                className={cx(
                                  'select-input',
                                  'role-level-select',
                                  `is-${privilege.level.toLowerCase()}`,
                                )}
                                value={privilege.level}
                                onChange={(event) =>
                                  setPrivilegeLevel(
                                    privilege.name,
                                    event.target.value as PrivilegeLevel,
                                  )
                                }
                                aria-label={`${privilege.name} access level`}
                              >
                                {PRIVILEGE_LEVELS.map((level) => (
                                  <option key={level} value={level}>
                                    {level}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <span className="cell-subtle">
                                {PRIVILEGE_LEVEL_LABELS[privilege.level]}
                              </span>
                            </td>
                            <td className="row-actions-cell">
                              <IconButton
                                label={`Remove ${privilege.name}`}
                                onClick={() => removePrivilege(privilege.name)}
                              >
                                <Trash2 size={14} />
                              </IconButton>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </SectionCard>
            </>
          )}
        </div>
      </div>

      {removedRoles.length > 0 ? (
        <SectionCard
          title="Removed roles"
          description="These roles will be deleted from the rebuilt package. Restore one to keep it."
          icon={<AlertTriangle size={18} />}
        >
          <div className="role-removed-list">
            {removedRoles.map((role) => (
              <div className="role-removed-item" key={role.id}>
                <span>
                  <strong>{role.name || 'Untitled role'}</strong>
                  <code>{role.id}</code>
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<RotateCcw size={14} />}
                  onClick={() => {
                    onRestoreRole(role.id)
                    selectRole(role.id)
                  }}
                >
                  Restore
                </Button>
              </div>
            ))}
          </div>
        </SectionCard>
      ) : null}

      <div className="info-footnote">
        <Info size={15} />
        <span>
          Roles are written into the ZIP only. Adding a role also adds a type 20 root component in{' '}
          <code>solution.xml</code>; removing one removes that root component. Removing a role from the package
          does not delete it from an environment where it is already imported, and users or teams may still
          reference it there.
        </span>
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add security role"
        description="Create a role with a new GUID. You can start empty or copy the privileges from an existing role."
        size="sm"
        footer={
          <>
            <span className="modal-footer-note" />
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              icon={<Plus size={15} />}
              disabled={!newRoleName.trim() || newRoleNameTaken}
              onClick={submitNewRole}
            >
              Add role
            </Button>
          </>
        }
      >
        <div className="role-add-form">
          <Field
            label="Role name"
            htmlFor="new-role-name"
            error={newRoleNameTaken ? 'A role with this name already exists in the package.' : undefined}
            hint="Use a name that identifies the job function or access level."
          >
            <input
              id="new-role-name"
              className="text-input"
              value={newRoleName}
              onChange={(event) => setNewRoleName(event.target.value)}
              placeholder="Contoso Field Inspector"
              autoFocus
            />
          </Field>
          <Field
            label="Copy privileges from"
            htmlFor="clone-role"
            hint="Optional. The new role gets the same privilege names and access depths."
          >
            <select
              id="clone-role"
              className="select-input"
              value={cloneFrom}
              onChange={(event) => setCloneFrom(event.target.value)}
            >
              <option value="">Start with no privileges</option>
              {[...effectiveRoles]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name || 'Untitled role'} ({role.privileges.length} privileges)
                  </option>
                ))}
            </select>
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={removeTarget !== null}
        title="Remove this security role?"
        description="The role and its type 20 root component will be removed when the ZIP is rebuilt."
        confirmLabel="Remove role"
        danger
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => {
          if (removeTarget) {
            onRemoveRole(removeTarget.id)
            if (selected?.id === removeTarget.id) resetPrivilegeFilters()
          }
          setRemoveTarget(null)
        }}
      >
        <p>
          <strong>{removeTarget?.name || 'Untitled role'}</strong> will no longer be part of the downloaded
          solution. Existing assignments in a target environment are not deleted by a solution import. You can
          restore the role before downloading if you change your mind.
        </p>
      </ConfirmDialog>
    </div>
  )
}

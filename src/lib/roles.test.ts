import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import {
  addRootComponent,
  addSecurityRole,
  parseSecurityRoles,
  removeSecurityRole,
  setSecurityRole,
} from './xml'
import {
  buildEditedPackage,
  effectiveSecurityRoles,
  initialEdits,
  loadSolutionPackage,
} from './package'

const roleId = '11111111-1111-1111-1111-111111111111'

const customizationsXml = `<?xml version="1.0" encoding="utf-8"?>
<ImportExportXml>
  <Roles>
    <Role id="{${roleId}}" name="Field Agent">
      <IsCustomizable>1</IsCustomizable>
      <Description>Field inspection role.</Description>
      <IsAutoAssigned>0</IsAutoAssigned>
      <RolePrivileges>
        <RolePrivilege name="prvReadAccount" level="Global" />
        <RolePrivilege name="prvWritecon_inspection" level="Basic" />
      </RolePrivileges>
    </Role>
  </Roles>
</ImportExportXml>`

describe('security role XML', () => {
  it('reads role metadata and privileges', () => {
    const roles = parseSecurityRoles(customizationsXml)
    expect(roles).toHaveLength(1)
    expect(roles[0].id).toBe(roleId)
    expect(roles[0].name).toBe('Field Agent')
    expect(roles[0].isCustomizable).toBe(true)
    expect(roles[0].privileges).toEqual([
      { name: 'prvReadAccount', level: 'Global' },
      { name: 'prvWritecon_inspection', level: 'Basic' },
    ])
  })

  it('renames a role and replaces privileges without dropping metadata', () => {
    const updated = setSecurityRole(customizationsXml, roleId, {
      name: 'Senior Field Agent',
      isCustomizable: false,
      privileges: [
        { name: 'prvCreatecon_inspection', level: 'Local' },
        { name: 'prvReadAccount', level: 'Deep' },
      ],
    })

    expect(updated).toContain('<ImportExportXml')
    expect(updated).toContain('<Roles>')
    expect(updated).toContain('name="Senior Field Agent"')
    expect(updated).toContain('<IsCustomizable>0</IsCustomizable>')
    expect(updated).toContain('<Description>Field inspection role.</Description>')
    expect(updated).toContain('name="prvCreatecon_inspection" level="Local"')
    expect(updated).toContain('name="prvReadAccount" level="Deep"')
    expect(updated).not.toContain('prvWritecon_inspection')

    const role = parseSecurityRoles(updated)[0]
    expect(role.name).toBe('Senior Field Agent')
    expect(role.isCustomizable).toBe(false)
    expect(role.privileges).toHaveLength(2)
  })

  it('adds and removes roles while keeping customizations valid', () => {
    const newId = '22222222-2222-2222-2222-222222222222'
    const added = addSecurityRole(customizationsXml, {
      id: newId,
      name: 'Approver',
      isCustomizable: true,
      privileges: [{ name: 'prvApprovecon_inspection', level: 'Global' }],
    })

    expect(added).toContain('name="Approver"')
    expect(parseSecurityRoles(added)).toHaveLength(2)

    const removed = removeSecurityRole(customizationsXml, roleId)
    expect(removed).toContain('<Roles />')
    expect(parseSecurityRoles(removed)).toHaveLength(0)
  })

  it('adds a type 20 root component once', () => {
    const solution = `<ImportExportXml>
  <SolutionManifest>
    <RootComponents />
  </SolutionManifest>
</ImportExportXml>`
    const updated = addRootComponent(solution, {
      type: 20,
      id: `{${roleId.toUpperCase()}}`,
      behavior: '0',
    })

    expect(updated).toContain(`<RootComponent type="20" id="{${roleId}}" behavior="0" />`)
    expect(
      addRootComponent(updated, { type: 20, id: roleId, behavior: '0' }).match(/<RootComponent\b/g),
    ).toHaveLength(1)
  })
})

const solutionXml = `<?xml version="1.0" encoding="utf-8"?>
<ImportExportXml>
  <SolutionManifest>
    <UniqueName>Contoso.Roles</UniqueName>
    <LocalizedNames>
      <LocalizedName description="Contoso Roles" languagecode="1033" />
    </LocalizedNames>
    <Version>1.0.0.0</Version>
    <Managed>0</Managed>
    <Publisher>
      <UniqueName>Contoso</UniqueName>
      <LocalizedNames>
        <LocalizedName description="Contoso Publisher" languagecode="1033" />
      </LocalizedNames>
      <CustomizationPrefix>con</CustomizationPrefix>
    </Publisher>
    <RootComponents>
      <RootComponent type="20" id="{${roleId}}" behavior="0" />
      <RootComponent type="20" id="{33333333-3333-3333-3333-333333333333}" behavior="0" />
    </RootComponents>
  </SolutionManifest>
</ImportExportXml>`

const inlineRoleId = '33333333-3333-3333-3333-333333333333'
const newRoleId = '44444444-4444-4444-4444-444444444444'

const packageCustomizations = `<?xml version="1.0" encoding="utf-8"?>
<ImportExportXml>
  <Roles>
    <Role id="{${inlineRoleId}}" name="Inline Admin">
      <IsCustomizable>1</IsCustomizable>
      <RolePrivileges>
        <RolePrivilege name="prvReadAccount" level="Global" />
      </RolePrivileges>
    </Role>
  </Roles>
</ImportExportXml>`

const sidecarRole = `<?xml version="1.0" encoding="utf-8"?>
<Role id="{${roleId}}" name="Field Agent" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <IsCustomizable>1</IsCustomizable>
  <Description>Sidecar role.</Description>
  <RolePrivileges>
    <RolePrivilege name="prvReadAccount" level="Global" />
  </RolePrivileges>
</Role>`

async function rolesZip(): Promise<File> {
  const zip = new JSZip()
  zip.file('solution.xml', solutionXml)
  zip.file('customizations.xml', packageCustomizations)
  zip.file('Roles/Field Agent.xml', sidecarRole)
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  return new File([bytes.buffer as ArrayBuffer], 'Contoso.Roles_1.0.0.0_unmanaged.zip', {
    type: 'application/zip',
  })
}

describe('security role rebuild', () => {
  it('deletes a sidecar file and its root component when its only role is removed', async () => {
    const pkg = await loadSolutionPackage(await rolesZip())
    const edits = initialEdits(pkg)
    edits.roleRemovals = [roleId]

    const result = await buildEditedPackage(pkg, edits)
    expect(result.removedSecurityRoles).toBe(1)

    const output = await JSZip.loadAsync(await result.blob.arrayBuffer())
    expect(output.file('Roles/Field Agent.xml')).toBeNull()

    const solution = await output.file('solution.xml')!.async('string')
    expect(solution).not.toContain(roleId)
    expect(solution).toContain(inlineRoleId)

    const customizations = await output.file('customizations.xml')!.async('string')
    expect(customizations).toContain('Inline Admin')
  })

  it('updates sidecars, removes inline roles and adds new roles with root components', async () => {
    const pkg = await loadSolutionPackage(await rolesZip())
    expect(pkg.securityRoles).toHaveLength(2)
    expect(pkg.securityRoles.find((role) => role.id === roleId)?.sidecar).toBe(true)

    const edits = initialEdits(pkg)
    edits.roleEdits = {
      [roleId]: {
        name: 'Senior Field Agent',
        isCustomizable: false,
        privileges: [
          { name: 'prvReadAccount', level: 'Deep' },
          { name: 'prvCreatecon_inspection', level: 'Local' },
        ],
      },
    }
    edits.roleRemovals = [inlineRoleId]
    edits.roleAdditions = [
      {
        id: newRoleId,
        name: 'Approver',
        isCustomizable: true,
        privileges: [{ name: 'prvApprovecon_inspection', level: 'Global' }],
      },
    ]

    const effective = effectiveSecurityRoles(pkg, edits)
    expect(effective.map((role) => role.name).sort()).toEqual(['Approver', 'Senior Field Agent'])

    const result = await buildEditedPackage(pkg, edits)
    expect(result.updatedSecurityRoles).toBe(1)
    expect(result.removedSecurityRoles).toBe(1)
    expect(result.addedSecurityRoles).toBe(1)

    const output = await JSZip.loadAsync(await result.blob.arrayBuffer())
    const sidecar = await output.file('Roles/Field Agent.xml')!.async('string')
    expect(sidecar).toContain('name="Senior Field Agent"')
    expect(sidecar).toContain('<IsCustomizable>0</IsCustomizable>')
    expect(sidecar).toContain('<Description>Sidecar role.</Description>')
    expect(sidecar).toContain('name="prvReadAccount" level="Deep"')
    expect(sidecar).toContain('name="prvCreatecon_inspection" level="Local"')

    const customizations = await output.file('customizations.xml')!.async('string')
    expect(customizations).toContain('<ImportExportXml')
    expect(customizations).toContain('<Roles>')
    expect(customizations).not.toContain('Inline Admin')
    expect(customizations).toContain('name="Approver"')
    expect(customizations).toContain('prvApprovecon_inspection')

    const solution = await output.file('solution.xml')!.async('string')
    expect(solution).toContain(roleId)
    expect(solution).not.toContain(inlineRoleId)
    expect(solution).toContain(newRoleId)
    expect(solution.match(/<RootComponent\b/g)).toHaveLength(2)
  })
})

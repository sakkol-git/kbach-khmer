package com.khmercanvas.api.studio;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.meakea.MeakeaClient;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Membership and its administrative history are changed in a single transaction. */
@Service
@RequiredArgsConstructor
class StudioMembers {

  private final JdbcTemplate jdbc;
  private final StudioAccess access;

  record Change(String displayName, Set<StudioRole> roles, Boolean active) {}

  Optional<StudioMember> active(UUID id) {
    return jdbc.query("SELECT * FROM studio_member WHERE id = ? AND active", this::read, id)
        .stream().findFirst();
  }

  /**
   * Everyone who arrives from MEAKEA for the first time joins as a designer. An existing membership
   * is left as it is, so roles an administrator chose, or a disabled access, survive the next sign-in.
   */
  void joinAsDesigner(MeakeaClient.User user) {
    jdbc.update("""
        INSERT INTO studio_member (id, display_name, active, roles) VALUES (?, ?, true, ARRAY[?]::text[])
        ON CONFLICT (id) DO NOTHING
        """, user.id(), user.displayName(), StudioRole.DESIGNER.name());
  }

  List<StudioMember> list() {
    access.require(StudioRole.ADMIN);
    return jdbc.query("SELECT * FROM studio_member ORDER BY display_name, id", this::read);
  }

  @Transactional
  public StudioMember change(UUID id, Change change) {
    access.require(StudioRole.ADMIN);
    UUID actor = UUID.fromString(access.actor());
    if (actor.equals(id)) access.deny();
    String name = change.displayName() == null ? "" : change.displayName().strip();
    if (name.isBlank() || name.length() > 100 || name.chars().anyMatch(Character::isISOControl)) {
      throw ApiException.field(
          "displayName",
          name.isBlank()
              ? FieldErrorCode.REQUIRED
              : name.length() > 100 ? FieldErrorCode.TOO_LONG : FieldErrorCode.CONTROL_CHARACTERS,
          "Use a name between 1 and 100 characters.");
    }
    if (change.roles() == null || change.roles().isEmpty() || change.roles().stream().anyMatch(role -> role == null)) {
      throw ApiException.field("roles", FieldErrorCode.REQUIRED, "Select at least one Studio role.");
    }
    if (change.active() == null) {
      throw ApiException.field(
          "active", FieldErrorCode.REQUIRED, "Choose a membership status.");
    }

    // Serialize concurrent administrator changes so two admins cannot disable each other.
    List<UUID> admins = jdbc.queryForList(
        "SELECT id FROM studio_member WHERE active AND 'ADMIN' = ANY(roles) ORDER BY id FOR UPDATE",
        UUID.class);
    if (!admins.contains(actor)) access.deny();
    // Saving without a change is not a decision to record, and must not end the member's sessions.
    Optional<StudioMember> unchanged =
        jdbc.query("SELECT * FROM studio_member WHERE id = ?", this::read, id).stream()
            .filter(member -> member.displayName().equals(name)
                && member.active() == change.active() && member.roles().equals(change.roles()))
            .findFirst();
    if (unchanged.isPresent()) return unchanged.get();

    String roles = change.roles().stream().sorted().map(Enum::name).collect(Collectors.joining(","));
    StudioMember saved = jdbc.queryForObject("""
        INSERT INTO studio_member (id, display_name, active, roles)
        VALUES (?, ?, ?, string_to_array(?, ','))
        ON CONFLICT (id) DO UPDATE SET display_name = excluded.display_name,
          active = excluded.active, roles = excluded.roles, version = studio_member.version + 1
        RETURNING *
        """, this::read, id, name, change.active(), roles);
    jdbc.update("""
        INSERT INTO studio_member_change (member_id, version, changed_by, display_name, active, roles)
        SELECT id, version, ?, display_name, active, roles FROM studio_member WHERE id = ?
        """, actor, id);
    return saved;
  }

  private StudioMember read(ResultSet row, int index) throws SQLException {
    Set<StudioRole> roles = EnumSet.noneOf(StudioRole.class);
    for (String name : (String[]) row.getArray("roles").getArray()) roles.add(StudioRole.valueOf(name));
    return new StudioMember(row.getObject("id", UUID.class), row.getString("display_name"),
        roles, row.getBoolean("active"), row.getLong("version"));
  }
}
